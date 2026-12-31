"""Visibility, moderation, search filters and expiry."""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

from app.core.config import settings
from app.core.maintenance import run_maintenance
from tests.factories import (
    API,
    Account,
    apply,
    clean_database,
    create_company,
    create_job,
    execute,
    register,
)


@pytest.fixture(autouse=True)
async def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    yield
    await clean_database()


@pytest.fixture
async def employer(client: AsyncClient) -> Account:
    return await register(client, "employer")


@pytest.fixture
async def company(client: AsyncClient, employer: Account) -> dict:
    return await create_company(client, employer, name="Abay Trading", industry="Retail")


async def search(client: AsyncClient, **params) -> list[str]:
    response = await client.get(f"{API}/jobs/search", params=params)
    assert response.status_code == 200, response.text
    return [job["title"] for job in response.json()["items"]]


async def moderate(client: AsyncClient, admin: Account, job_id: str, action: str) -> None:
    response = await client.patch(
        f"{API}/admin/jobs/{job_id}/moderate", json={"action": action}, headers=admin.headers
    )
    assert response.status_code == 200, response.text


async def assert_unavailable(client: AsyncClient, seeker: Account, job_id: str) -> None:
    assert await search(client) == []
    assert (await client.get(f"{API}/jobs")).json()["total"] == 0
    assert (await client.get(f"{API}/jobs/{job_id}")).status_code == 404
    assert (await client.get(f"{API}/jobs/{job_id}", headers=seeker.headers)).status_code == 404
    assert (await apply(client, seeker, job_id)).status_code == 404
    saved = await client.post(f"{API}/saved-jobs/{job_id}", headers=seeker.headers)
    assert saved.status_code == 404


async def test_rejected_job_disappears_and_cannot_be_republished(
    client: AsyncClient, employer: Account, company: dict
) -> None:
    seeker, admin = await register(client), await register(client, "admin")
    job = await create_job(client, employer, company["id"])
    await moderate(client, admin, job["id"], "reject")
    await assert_unavailable(client, seeker, job["id"])

    publish = await client.patch(f"{API}/jobs/{job['id']}/publish", headers=employer.headers)
    assert publish.status_code == 403
    mine = (await client.get(f"{API}/jobs/mine", headers=employer.headers)).json()
    assert mine["items"][0]["is_hidden"] is True

    await moderate(client, admin, job["id"], "approve")
    assert await search(client) == ["Accountant"]


async def test_suspended_company_takes_its_jobs_along(
    client: AsyncClient, employer: Account, company: dict
) -> None:
    seeker, admin = await register(client), await register(client, "admin")
    job = await create_job(client, employer, company["id"])
    assert await search(client) == ["Accountant"]
    await client.delete(f"{API}/admin/companies/{company['id']}", headers=admin.headers)
    await assert_unavailable(client, seeker, job["id"])


async def test_deadline_closes_applications_at_once_and_status_follows(
    client: AsyncClient, employer: Account, company: dict
) -> None:
    seeker, late = await register(client), await register(client)
    deadline = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    job = await create_job(client, employer, company["id"], application_deadline=deadline)
    assert job["is_open"] is True
    assert (await apply(client, seeker, job["id"])).status_code == 201
    await execute("UPDATE jobs SET application_deadline = now() - interval '1 minute'")

    assert await search(client) == []
    assert (await client.get(f"{API}/jobs/{job['id']}")).json()["is_open"] is False
    response = await apply(client, late, job["id"])
    assert response.status_code == 400
    assert "deadline" in response.json()["detail"]

    await run_maintenance()
    own = await client.get(f"{API}/jobs/{job['id']}", headers=employer.headers)
    assert own.json()["status"] == "expired"
    # Applicants can still read it; everyone else no longer finds it.
    url = f"{API}/jobs/{job['id']}"
    assert (await client.get(url, headers=seeker.headers)).status_code == 200
    assert (await client.get(url, headers=late.headers)).status_code == 404

    reopen = await client.patch(f"{url}/publish", headers=employer.headers)
    assert reopen.status_code == 400
    new_deadline = (datetime.now(UTC) + timedelta(days=3)).isoformat()
    await client.put(url, json={"application_deadline": new_deadline}, headers=employer.headers)
    reopened = await client.patch(f"{url}/publish", headers=employer.headers)
    assert reopened.json()["posted_date"] == job["posted_date"]


async def test_employers_cannot_feature_their_own_jobs(
    client: AsyncClient, employer: Account, company: dict
) -> None:
    admin = await register(client, "admin")
    job = await create_job(client, employer, company["id"], is_featured=True)
    assert job["is_featured"] is False
    await moderate(client, admin, job["id"], "feature")
    assert await search(client, is_featured=True) == ["Accountant"]


async def test_update_can_clear_optional_but_not_required_fields(
    client: AsyncClient, employer: Account, company: dict
) -> None:
    job = await create_job(client, employer, company["id"], salary_min=5000, location="Adama")
    url = f"{API}/jobs/{job['id']}"
    cleared = await client.put(
        url, json={"salary_min": None, "location": None}, headers=employer.headers
    )
    assert cleared.json()["salary_min"] is None
    assert cleared.json()["location"] is None
    refused = await client.put(url, json={"title": None}, headers=employer.headers)
    assert refused.status_code == 422


async def test_own_jobs_and_drafts(client: AsyncClient, employer: Account, company: dict) -> None:
    rival = await register(client, "employer")
    second = await create_company(client, employer)
    draft = await create_job(client, employer, company["id"], publish=False, title="Draft job")
    await create_job(client, employer, second["id"], title="Open job")
    url = f"{API}/jobs/mine"

    async def titles(**params) -> set[str]:
        response = await client.get(url, params=params, headers=employer.headers)
        return {job["title"] for job in response.json()["items"]}

    assert await titles() == {"Draft job", "Open job"}
    assert await titles(status="draft") == {"Draft job"}
    assert await titles(company_id=second["id"]) == {"Open job"}
    assert await titles(q="open") == {"Open job"}
    assert (await client.get(url, headers=rival.headers)).json()["total"] == 0
    assert (await client.get(url, headers=(await register(client)).headers)).status_code == 403

    await client.delete(f"{API}/jobs/{draft['id']}", headers=employer.headers)
    assert await titles() == {"Open job"}


async def test_search_filters(client: AsyncClient, employer: Account, company: dict) -> None:
    other = await create_company(client, employer, name="Blue Nile Software", industry="IT")
    await create_job(
        client,
        employer,
        company["id"],
        title="Shop Manager",
        location="Bahir Dar",
        region="Amhara",
        education_level="diploma",
        experience_level="mid",
        salary_min=15000,
    )
    await create_job(
        client,
        employer,
        other["id"],
        title="Junior Programmer",
        work_arrangement="hybrid",
        employment_type="internship",
        education_level="bachelor",
        category="Software Development",
        salary_max=8000,
    )
    await create_job(
        client,
        employer,
        other["id"],
        title="Programmer 100% remote",
        work_arrangement="remote",
        employment_type="contract",
        salary_min=500,
        currency="USD",
    )
    cases: list[tuple[dict, set[str]]] = [
        ({"q": "programmers"}, {"Junior Programmer", "Programmer 100% remote"}),
        ({"q": "progr"}, {"Junior Programmer", "Programmer 100% remote"}),
        ({"q": "blue nile"}, {"Junior Programmer", "Programmer 100% remote"}),
        ({"q": "100%"}, {"Programmer 100% remote"}),
        ({"title": "manager"}, {"Shop Manager"}),
        ({"company": "abay"}, {"Shop Manager"}),
        ({"location": "bahir"}, {"Shop Manager"}),
        ({"location": "amhara"}, {"Shop Manager"}),
        ({"industry": "retail"}, {"Shop Manager"}),
        ({"category": "software development"}, {"Junior Programmer"}),
        ({"education_level": "diploma"}, {"Shop Manager"}),
        (
            {"education_level": ["diploma", "bachelor"]},
            {"Shop Manager", "Junior Programmer"},
        ),
        (
            {"employment_type": ["internship", "contract"]},
            {"Junior Programmer", "Programmer 100% remote"},
        ),
        ({"work_arrangement": "hybrid"}, {"Junior Programmer"}),
        ({"is_remote": True}, {"Programmer 100% remote"}),
        ({"salary_min": 10000}, {"Shop Manager"}),
        ({"salary_max": 9000}, {"Junior Programmer"}),
        ({"salary_min": 100, "currency": "USD"}, {"Programmer 100% remote"}),
        ({"q": "programmer", "work_arrangement": "remote"}, {"Programmer 100% remote"}),
        ({"q": "'; DROP TABLE jobs; --"}, set()),
    ]
    for params, expected in cases:
        assert set(await search(client, **params)) == expected, params
    invalid = await client.get(f"{API}/jobs/search", params={"work_arrangement": "moon"})
    assert invalid.status_code == 422


async def test_older_clients_can_still_send_is_remote(
    client: AsyncClient, employer: Account, company: dict
) -> None:
    job = await create_job(client, employer, company["id"], is_remote=True)
    assert job["work_arrangement"] == "remote"
    changed = await client.put(
        f"{API}/jobs/{job['id']}", json={"work_arrangement": "hybrid"}, headers=employer.headers
    )
    assert changed.json()["is_remote"] is False


async def test_viewing_is_not_editing(
    client: AsyncClient, employer: Account, company: dict
) -> None:
    job = await create_job(client, employer, company["id"])
    url = f"{API}/jobs/{job['id']}"
    await client.get(url, headers=employer.headers)
    viewed = (await client.get(url)).json()
    assert viewed["views_count"] == 1
    assert viewed["updated_at"] == job["updated_at"]

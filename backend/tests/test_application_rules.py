"""Concurrency, several companies, timeline, notes and statistics."""

import asyncio

import pytest
from httpx import AsyncClient

from app.core.config import settings
from tests.factories import (
    API,
    Account,
    apply,
    clean_database,
    create_company,
    create_job,
    register,
    upload_cv,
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
async def job(client: AsyncClient, employer: Account) -> dict:
    company = await create_company(client, employer)
    return await create_job(client, employer, company["id"])


async def move(client: AsyncClient, employer: Account, application_id: str, status: str, **extra):
    return await client.patch(
        f"{API}/applications/{application_id}/status",
        json={"status": status, **extra},
        headers=employer.headers,
    )


async def test_double_submit_creates_one_application(client: AsyncClient, job: dict) -> None:
    seeker = await register(client)
    await upload_cv(client, seeker)
    data = {"job_id": job["id"]}
    responses = await asyncio.gather(
        *(
            client.post(f"{API}/applications", data=data, headers=seeker.headers)
            for _ in range(6)
        )
    )
    assert sorted(r.status_code for r in responses) == [201, 409, 409, 409, 409, 409]
    detail = await client.get(f"{API}/jobs/{job['id']}")
    assert detail.json()["applications_count"] == 1


async def test_withdraw_and_apply_again(client: AsyncClient, employer: Account, job: dict) -> None:
    seeker = await register(client)
    first = (await apply(client, seeker, job["id"])).json()["id"]
    await client.patch(f"{API}/applications/{first}/withdraw", headers=seeker.headers)
    assert (await move(client, employer, first, "viewed")).status_code == 400
    assert (await apply(client, seeker, job["id"])).status_code == 201
    summary = (await client.get(f"{API}/applications/me/summary", headers=seeker.headers)).json()
    assert (summary["total"], summary["active"]) == (2, 1)
    assert summary["by_status"]["withdrawn"] == 1
    assert (await client.get(f"{API}/jobs/{job['id']}")).json()["applications_count"] == 1


async def test_employer_sees_the_applicants_of_every_company_and_no_others(
    client: AsyncClient, employer: Account, job: dict
) -> None:
    second = await create_company(client, employer)
    other_job = await create_job(client, employer, second["id"])
    rival = await register(client, "employer")
    rival_company = await create_company(client, rival)
    rival_job = await create_job(client, rival, rival_company["id"])
    almaz = await register(client, first_name="Almaz", last_name="Tesfaye")
    bekele = await register(client, first_name="Bekele", last_name="Girma")
    for seeker, target in ((almaz, job), (bekele, other_job), (bekele, rival_job)):
        assert (await apply(client, seeker, target["id"])).status_code == 201

    async def names(account: Account, **params) -> set[str]:
        response = await client.get(
            f"{API}/applications/company", params=params, headers=account.headers
        )
        assert response.status_code == 200, response.text
        return {item["applicant"]["full_name"] for item in response.json()["items"]}

    assert await names(employer) == {"Almaz Tesfaye", "Bekele Girma"}
    assert await names(employer, company_id=second["id"]) == {"Bekele Girma"}
    assert await names(employer, applicant="almaz t") == {"Almaz Tesfaye"}
    assert await names(employer, job_id=rival_job["id"]) == set()
    assert await names(employer, company_id=rival_company["id"]) == set()
    assert await names(rival) == {"Bekele Girma"}


async def test_timeline_profile_and_private_notes(
    client: AsyncClient, employer: Account, job: dict
) -> None:
    seeker = await register(client, phone="0911234567")
    await client.put(
        f"{API}/profiles/me/job-seeker", json={"skills": ["Excel"]}, headers=seeker.headers
    )
    application_id = (await apply(client, seeker, job["id"])).json()["id"]
    url = f"{API}/applications/{application_id}"
    assert (await move(client, employer, application_id, "viewed")).status_code == 200
    noted = await client.patch(
        f"{url}/notes", json={"employer_notes": "Call back"}, headers=employer.headers
    )
    assert noted.json()["employer_notes"] == "Call back"

    seen = (await client.get(url, headers=employer.headers)).json()
    assert seen["applicant_phone"] == "+251911234567"
    assert seen["applicant_profile"]["skills"] == ["Excel"]
    assert seen["next_statuses"] == ["shortlisted", "rejected"]

    own = (await client.get(url, headers=seeker.headers)).json()
    assert [change["status"] for change in own["status_changes"]] == ["applied", "viewed"]
    assert "Call back" not in str(own)
    assert not {"employer_notes", "next_statuses"} & own.keys()

    for outsider, status in ((seeker, 403), (await register(client, "employer"), 404)):
        response = await client.patch(
            f"{url}/notes", json={"employer_notes": "x"}, headers=outsider.headers
        )
        assert response.status_code == status


async def test_recruitment_statistics(client: AsyncClient, employer: Account, job: dict) -> None:
    await create_job(client, employer, job["company_id"], publish=False)
    for _ in range(2):
        await apply(client, await register(client), job["id"])
    await client.get(f"{API}/jobs/{job['id']}")
    url = f"{API}/applications/company/statistics"
    stats = (await client.get(url, headers=employer.headers)).json()
    assert stats["total_jobs"] == 2
    assert stats["jobs_by_status"]["draft"] == 1
    assert stats["total_views"] == 1
    assert stats["total_applications"] == 2
    assert stats["applications_last_30_days"][0]["count"] == 2
    assert stats["top_jobs"][0]["applications_count"] == 2
    empty = (await client.get(url, headers=(await register(client, "employer")).headers)).json()
    assert empty["total_jobs"] == empty["total_applications"] == 0
    assert (await client.get(url, headers=(await register(client)).headers)).status_code == 403

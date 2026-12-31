"""Saved searches, and who hears about a new job because of them."""

import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import select, true

from app.core.database import AsyncSessionLocal
from app.models.company import Company
from app.models.job import Job
from app.models.saved_search import SavedSearch
from app.repositories.saved_search_repository import SavedSearchRepository, _matches
from tests.factories import (
    API,
    Account,
    clean_database,
    create_company,
    create_job,
    execute,
    register,
)

SEARCHES = f"{API}/saved-searches"


@pytest.fixture(autouse=True)
async def clean():
    await clean_database()
    yield
    await clean_database()


async def save(client: AsyncClient, seeker: Account, **filters):
    return await client.post(SEARCHES, json=filters, headers=seeker.headers)


async def titles(client: AsyncClient, account: Account) -> list[str]:
    response = await client.get(f"{API}/notifications", headers=account.headers)
    return [item["title"] for item in response.json()["items"]]


async def test_save_list_and_remove(client: AsyncClient) -> None:
    seeker, other = await register(client), await register(client)
    saved = await save(
        client, seeker, q="  driver ", location="Adama", employment_type=["part-time", "contract"]
    )
    assert saved.status_code == 201, saved.text
    assert saved.json()["filters"] == {
        "q": "driver", "location": "Adama", "employment_type": ["contract", "part-time"],
    }
    again = await save(
        client, seeker, q="driver", location="Adama", company="",
        employment_type=["contract", "part-time", "contract"],
    )
    assert again.status_code == 409

    address = f"{SEARCHES}/{saved.json()['id']}"
    assert (await client.get(SEARCHES, headers=other.headers)).json() == []
    assert (await client.delete(address, headers=other.headers)).status_code == 404
    assert (await client.delete(address, headers=seeker.headers)).status_code == 204
    assert (await client.get(SEARCHES, headers=seeker.headers)).json() == []

    employer = await register(client, "employer")
    assert (await save(client, employer, q="driver")).status_code == 403


async def test_ten_searches_are_enough(client: AsyncClient) -> None:
    seeker = await register(client)
    for number in range(10):
        assert (await save(client, seeker, q=f"job {number}")).status_code == 201
    refused = await save(client, seeker, q="one more")
    assert refused.status_code == 400
    assert "10 searches" in refused.json()["detail"]


@pytest.mark.parametrize(
    "filters",
    [
        {},
        {"q": "   "},
        {"employment_type": []},
        {"employment_type": ["whenever"]},
        {"salary_min": 20000, "salary_max": 10000},
        {"days_ago": 7},
        {"q": "a" * 201},
    ],
)
async def test_searches_that_make_no_sense_are_refused(client: AsyncClient, filters) -> None:
    assert (await save(client, await register(client), **filters)).status_code == 422


async def test_new_jobs_reach_the_people_who_look_for_them(client: AsyncClient) -> None:
    employer = await register(client, "employer")
    company = await create_company(client, employer)
    searching, both, elsewhere, muted, blocked = [await register(client) for _ in range(5)]
    for seeker in (searching, both, muted, blocked):
        assert (await save(client, seeker, q="driver", location="Adama")).status_code == 201
    # Two searches that find the same job are still one message.
    await save(client, both, employment_type=["full-time"])
    await client.put(
        f"{API}/profiles/me/job-seeker",
        json={"title": "Driver", "city": "Adama"},
        headers=both.headers,
    )
    await save(client, elsewhere, q="driver", location="Gondar")
    silenced = await client.put(
        f"{API}/users/me/notification-preferences", json={"new_jobs": False}, headers=muted.headers
    )
    assert silenced.status_code == 200
    await execute("UPDATE users SET is_active = false WHERE email = :email", email=blocked.email)

    job = await create_job(client, employer, company["id"], title="Truck driver", location="Adama")
    assert await titles(client, searching) == ["New job for your search"]
    assert await titles(client, both) == ["New job for your search"]
    for seeker in (elsewhere, muted):
        assert await titles(client, seeker) == []
    await execute("UPDATE users SET is_active = true WHERE email = :email", email=blocked.email)
    assert await titles(client, blocked) == []

    # Opened again, it is not new.
    await client.patch(f"{API}/jobs/{job['id']}/close", headers=employer.headers)
    await client.patch(f"{API}/jobs/{job['id']}/publish", headers=employer.headers)
    assert len(await titles(client, searching)) == 1


FILTERS = [
    {"q": "drivers"},
    {"q": "truck driver"},
    {"q": "accou"},
    {"q": "lucy"},
    {"q": "-driver"},
    {"q": "50%_"},
    {"q": "ሹፌር"},
    {"company": "LUCY"},
    {"location": "adama"},
    {"location": "Oromia"},
    {"industry": "transport and logistics"},
    {"employment_type": ["contract", "part-time"]},
    {"experience_level": ["senior"]},
    {"education_level": ["diploma"]},
    {"work_arrangement": ["remote"]},
    {"salary_min": 15000},
    {"salary_max": 9000},
    {"salary_min": 9000, "salary_max": 16000},
    {"q": "driver", "location": "Adama", "salary_min": 5000},
]


async def test_alerts_follow_the_same_rules_as_the_search(client: AsyncClient) -> None:
    employer = await register(client, "employer")
    lucy = await create_company(client, employer, name="Lucy Coffee")
    abay = await create_company(client, employer, name="Abay 50%_ Trading")
    for company, fields in (
        (lucy, {"title": "Truck driver", "location": "Adama", "region": "Oromia",
                "industry": "Transport and Logistics", "salary_min": 8000, "salary_max": 10000}),
        (lucy, {"title": "Accountant", "experience_level": "senior", "education_level": "diploma",
                "salary_min": 15000, "employment_type": "contract"}),
        (abay, {"title": "ሹፌር", "location": "Adama", "salary_max": 20000}),
        (abay, {"title": "Developer", "work_arrangement": "remote", "currency": "USD",
                "salary_min": 20000, "employment_type": "part-time",
                "description": "You help our drivers with their app."}),
        (abay, {"title": "Guard", "location": "Gondar", "region": "Amhara"}),
    ):
        await create_job(client, employer, company["id"], **fields)
    everything = (await client.get(f"{API}/jobs/search")).json()["items"]
    assert len(everything) == 5

    seekers = {}
    for number, filters in enumerate(FILTERS):
        # More than one person, because each can keep only ten.
        if number % 10 == 0:
            seeker = await register(client)
        saved = await save(client, seeker, **filters)
        assert saved.status_code == 201, saved.text
        seekers[saved.json()["id"]] = filters

    async with AsyncSessionLocal() as session:
        rows = await session.execute(
            select(SavedSearch.id, Job.title)
            .select_from(SavedSearch)
            .join(Job, true())
            .join(Company, Company.id == Job.company_id)
            .where(_matches())
        )
        alerts: dict[str, set[str]] = {}
        for search_id, title in rows:
            alerts.setdefault(str(search_id), set()).add(title)
        assert await SavedSearchRepository(session).find_people_for(uuid.uuid4()) == []

    found_any = 0
    for search_id, filters in seekers.items():
        response = await client.get(f"{API}/jobs/search", params=filters)
        body = response.json()
        # Similar jobs are a help while searching, and no reason for a message.
        found = set() if body["is_similar"] else {job["title"] for job in body["items"]}
        assert alerts.get(search_id, set()) == found, filters
        found_any += bool(found)
    assert found_any >= 15

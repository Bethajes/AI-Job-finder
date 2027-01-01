"""The invented data for test copies, `scripts/demo_data.py`."""

import pytest
from httpx import AsyncClient

from app.core.database import AsyncSessionLocal
from scripts.demo_data import COMPANIES, JOBS, SEEKER, create_demo_data
from tests.factories import API, clean_database, create_company, create_job, register

PASSWORD = "for-the-demo"


async def fill(language: str) -> None:
    async with AsyncSessionLocal() as session:
        await create_demo_data(session, language, PASSWORD)


@pytest.mark.parametrize("language", ["en", "am"])
async def test_every_screen_has_something_to_show(client: AsyncClient, language: str) -> None:
    await clean_database()
    await fill(language)

    answer = await client.post(f"{API}/auth/login", json={"email": SEEKER, "password": PASSWORD})
    headers = {"Authorization": f"Bearer {answer.json()['access_token']}"}

    async def get(path: str) -> dict | list:
        response = await client.get(f"{API}{path}", headers=headers)
        assert response.status_code == 200, response.text
        return response.json()

    recommended = (await get("/jobs/recommended"))["items"]
    assert len(recommended) >= 3
    assert all(job["match"]["skills"] for job in recommended)
    applications = (await get("/applications/me"))["items"]
    assert {one["status"] for one in applications} == {"viewed", "interviewed"}
    [invited] = [one["id"] for one in applications if one["status"] == "interviewed"]
    assert len((await get(f"/applications/{invited}/messages"))["items"]) == 4
    assert len(await get("/profiles/me/resumes")) == 1


async def test_again_replaces_only_its_own(client: AsyncClient) -> None:
    await clean_database()
    employer = await register(client, "employer")
    company = await create_company(client, employer)
    await create_job(client, employer, company["id"], title="A real job")

    await fill("en")
    await fill("am")

    found = (await client.get(f"{API}/jobs/search", params={"limit": 50})).json()["items"]
    titles = [job["title"] for job in found]
    assert sorted(titles) == sorted(["A real job", *(job["title"]["am"] for job in JOBS)])
    assert len({job["company"]["id"] for job in found}) == len(COMPANIES) + 1

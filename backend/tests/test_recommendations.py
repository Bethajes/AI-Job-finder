"""Jobs for a job seeker, by profession, skills, place and experience."""

import pytest
from httpx import AsyncClient

from app.repositories.recommendation_repository import region_of
from tests.factories import (
    API,
    Account,
    apply,
    clean_database,
    create_company,
    create_job,
    register,
)


async def seeker_with(client: AsyncClient, **profile) -> Account:
    seeker = await register(client)
    response = await client.put(
        f"{API}/profiles/me/job-seeker", json=profile, headers=seeker.headers
    )
    assert response.status_code == 200, response.text
    return seeker


async def recommended(client: AsyncClient, seeker: Account, **params) -> dict:
    response = await client.get(f"{API}/jobs/recommended", params=params, headers=seeker.headers)
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
async def post(client: AsyncClient):
    await clean_database()
    employer = await register(client, "employer")
    company = await create_company(client, employer)

    async def _post(title: str, **fields) -> dict:
        return await create_job(client, employer, company["id"], title=title, **fields)

    return _post


async def test_the_best_job_comes_first_with_its_reasons(client: AsyncClient, post) -> None:
    await post("Driver", location="Adama", region="Oromia")
    await post("Cashier", requirements=["Excel"], location="Gondar", region="Amhara")
    await post(
        "Accountant",
        requirements=["Excel", "Peachtree"],
        location="Adama",
        region="Oromia",
        experience_level="mid",
    )
    seeker = await seeker_with(
        client,
        title="Accountant",
        skills=["Peachtree", "Excel", "Photoshop"],
        city="Adama",
        experience_years=3,
    )

    found = await recommended(client, seeker)

    assert found["needs_profile"] is False
    assert [job["title"] for job in found["items"]] == ["Accountant", "Cashier"]
    best, other = found["items"]
    assert best["match"] == {
        "skills": ["Peachtree", "Excel"],
        "profession": True,
        "place": "city",
        "experience": True,
    }
    assert best["relevance_score"] == 80
    assert other["match"] == {
        "skills": ["Excel"],
        "profession": False,
        "place": None,
        "experience": False,
    }
    # Entry level is next to mid level.
    assert other["relevance_score"] == 15


async def test_place(client: AsyncClient, post) -> None:
    for title, fields in {
        "Same city": {"location": "Bole, Adama", "region": "Oromia"},
        "Same region": {"location": "Jimma", "region": "Oromia"},
        "Remote": {"location": "Gondar", "work_arrangement": "remote"},
        "Far away": {"location": "Gondar", "region": "Amhara"},
    }.items():
        await post(title, requirements=["Excel"], **fields)
    seeker = await seeker_with(client, skills=["Excel"], city="adama")

    places = {
        job["title"]: job["match"]["place"] for job in (await recommended(client, seeker))["items"]
    }

    assert places == {
        "Remote": "remote", "Same city": "city", "Same region": "region", "Far away": None,
    }
    assert list(places)[2:] == ["Same region", "Far away"]


async def test_without_a_city_the_place_does_not_count(client: AsyncClient, post) -> None:
    await post("Clerk", requirements=["Excel", "Word"], location="Gondar")
    await post("Cashier", requirements=["Excel"], work_arrangement="remote")
    seeker = await seeker_with(client, skills=["Excel", "Word"])

    items = (await recommended(client, seeker))["items"]

    assert [(job["title"], job["match"]["place"]) for job in items] == [
        ("Clerk", None),
        ("Cashier", None),
    ]


async def test_leaves_out_closed_jobs_and_jobs_already_applied_to(
    client: AsyncClient, post
) -> None:
    applied = await post("Accountant")
    await post("Accountant", description="A draft is not public", publish=False)
    left = await post("Accountant")
    seeker = await seeker_with(client, title="Accountant")
    assert (await apply(client, seeker, applied["id"])).status_code == 201

    found = await recommended(client, seeker)

    assert [job["id"] for job in found["items"]] == [left["id"]]
    assert found["total"] == 1


async def test_pages_do_not_repeat_jobs(client: AsyncClient, post) -> None:
    for _ in range(3):
        await post("Accountant")
    seeker = await seeker_with(client, title="Accountant")

    first = await recommended(client, seeker, limit=2)
    second = await recommended(client, seeker, limit=2, page=2)

    assert (first["total"], first["has_next"], second["has_next"]) == (3, True, False)
    assert len({job["id"] for job in first["items"] + second["items"]}) == 3


async def test_needs_a_profession_or_skills(client: AsyncClient, post) -> None:
    await post("Accountant", location="Adama")
    nobody = await register(client)
    only_city = await seeker_with(client, city="Adama")
    for seeker in (nobody, only_city):
        found = await recommended(client, seeker)
        assert (found["items"], found["needs_profile"]) == ([], True)


async def test_odd_skills_do_not_break_it(client: AsyncClient, post) -> None:
    await post("Accountant")
    seeker = await seeker_with(client, skills=["the", "100%_", "'); --", "ሂሳብ"], city="100%")
    assert (await recommended(client, seeker))["items"] == []


async def test_amharic_requirements_are_found(client: AsyncClient, post) -> None:
    await post("ጀማሪ የሂሳብ ሠራተኛ", requirements=["ሂሳብ አያያዝ", "ኤክሴል"])
    seeker = await seeker_with(client, skills=["ኤክሴል", "መንጃ ፈቃድ"])

    [job] = (await recommended(client, seeker))["items"]
    assert job["match"]["skills"] == ["ኤክሴል"]
    found = (await client.get(f"{API}/jobs/search", params={"q": "ሂሳብ አያያዝ"})).json()
    assert [job["title"] for job in found["items"]] == ["ጀማሪ የሂሳብ ሠራተኛ"]


def test_region_of() -> None:
    assert region_of(" hawassa ") == "Sidama"
    assert region_of("Nairobi") is None

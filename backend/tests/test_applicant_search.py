"""How an employer finds the right people among many applicants."""

import pytest
from httpx import AsyncClient

from tests.factories import (
    API,
    Account,
    apply,
    clean_database,
    create_company,
    create_job,
    register,
)

LIST = f"{API}/applications/company"


@pytest.fixture(autouse=True)
async def clean():
    yield
    await clean_database()


@pytest.fixture
async def employer(client: AsyncClient) -> Account:
    return await register(client, "employer")


@pytest.fixture
async def job(client: AsyncClient, employer: Account) -> dict:
    company = await create_company(client, employer)
    return await create_job(
        client, employer, company["id"], requirements=["Good with Excel", "Peachtree"]
    )


async def applicant(client: AsyncClient, job: dict, name: str, **profile) -> Account:
    seeker = await register(client, first_name=name, last_name="Bekele")
    if profile:
        saved = await client.put(
            f"{API}/profiles/me/job-seeker", json=profile, headers=seeker.headers
        )
        assert saved.status_code == 200, saved.text
    sent = await apply(client, seeker, job["id"])
    assert sent.status_code == 201, sent.text
    return seeker


async def found(client: AsyncClient, account: Account, **params) -> list[str]:
    response = await client.get(LIST, params=params, headers=account.headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["total"] == len(body["items"])
    return [item["applicant"]["full_name"].split()[0] for item in body["items"]]


async def test_search_looks_in_the_whole_profile(client: AsyncClient, employer, job) -> None:
    await applicant(
        client,
        job,
        "Almaz",
        title="Accountant",
        skills=["Peachtree"],
        work_experience=[
            {"job_title": "ሂሳብ ሠራተኛ", "company": "Lucy Coffee", "start_date": "2020-01"}
        ],
        education=[{"institution": "Adama University", "degree": "BA"}],
    )
    await applicant(client, job, "Dawit")

    for words in ("almaz", "ACCOUNT", "peach", "lucy accountant", "adama univ", "ሂሳብ"):
        assert await found(client, employer, search=words) == ["Almaz"], words
    assert await found(client, employer, search="almaz bekele") == ["Almaz"]
    assert await found(client, employer, search="almaz driver") == []
    # Not a pattern, and not the names of the fields in the database.
    for words in ("%", "_", "start_date", "institution"):
        assert await found(client, employer, search=words) == [], words
    assert len(await found(client, employer, search="  ")) == 2


async def test_a_strange_character_does_not_break_the_search(
    client: AsyncClient, employer, job
) -> None:
    strange = {"job_title": "Clerk", "company": "A\x00B", "start_date": "2020-01"}
    await applicant(client, job, "Almaz", work_experience=[strange])
    await applicant(client, job, "Dawit", title="Clerk")
    assert await found(client, employer, search="clerk") == ["Dawit"]
    assert await found(client, employer, search="almaz") == ["Almaz"]


async def test_city_and_experience(client: AsyncClient, employer, job) -> None:
    await applicant(client, job, "Almaz", city="Adama", experience_years=5)
    await applicant(client, job, "Dawit", city="Gondar", experience_years=1)
    await applicant(client, job, "Hana")
    assert await found(client, employer, city="adama") == ["Almaz"]
    assert await found(client, employer, min_experience=1) == ["Dawit", "Almaz"]
    assert await found(client, employer, min_experience=2, city="Gondar") == []


async def test_skills_that_the_job_mentions_come_first(
    client: AsyncClient, employer, job
) -> None:
    await applicant(client, job, "Almaz", skills=["Peachtree", "Driving", "excel"])
    seeker = await applicant(client, job, "Dawit", skills=["Excel"])
    await applicant(client, job, "Hana", skills=["Cooking"])
    await applicant(client, job, "Sara")

    assert await found(client, employer) == ["Sara", "Hana", "Dawit", "Almaz"]
    assert await found(client, employer, sort_by="matching_skills") == [
        "Almaz", "Dawit", "Sara", "Hana",
    ]
    items = (
        await client.get(LIST, params={"sort_by": "matching_skills"}, headers=employer.headers)
    ).json()["items"]
    assert [item["matching_skills"] for item in items] == [["Peachtree", "excel"], ["Excel"], [], []]
    detail = await client.get(f"{API}/applications/{items[0]['id']}", headers=employer.headers)
    assert detail.json()["matching_skills"] == ["Peachtree", "excel"]

    # An applicant does not see how the employer compares people.
    own = await client.get(f"{API}/applications/{items[1]['id']}", headers=seeker.headers)
    assert "matching_skills" not in own.json()


async def test_the_search_stays_inside_the_own_companies(
    client: AsyncClient, employer, job
) -> None:
    await applicant(client, job, "Almaz", skills=["Excel"], city="Adama")
    rival = await register(client, "employer")
    await create_company(client, rival)
    for params in ({"search": "almaz"}, {"city": "Adama"}, {"sort_by": "matching_skills"}):
        assert await found(client, rival, **params) == []


@pytest.mark.parametrize("params", [{"min_experience": -1}, {"sort_by": "email"}, {"search": "a" * 201}])
async def test_wrong_values_are_refused(client: AsyncClient, employer, params) -> None:
    response = await client.get(LIST, params=params, headers=employer.headers)
    assert response.status_code == 422

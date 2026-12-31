"""Following a company, and hearing about its new jobs."""

import uuid

import pytest
from httpx import AsyncClient

from app.services import company_service
from tests.factories import (
    API,
    Account,
    clean_database,
    create_company,
    create_job,
    execute,
    register,
)


@pytest.fixture(autouse=True)
async def clean():
    await clean_database()
    yield
    await clean_database()


async def follow(client: AsyncClient, account: Account, company_id: str) -> int:
    response = await client.put(f"{API}/companies/{company_id}/follow", headers=account.headers)
    return response.status_code


async def followed(client: AsyncClient, account: Account) -> list[dict]:
    response = await client.get(f"{API}/companies/followed", headers=account.headers)
    assert response.status_code == 200, response.text
    return response.json()


async def titles(client: AsyncClient, account: Account) -> list[str]:
    response = await client.get(f"{API}/notifications", headers=account.headers)
    return [item["title"] for item in response.json()["items"]]


async def test_follow_list_and_stop(client: AsyncClient) -> None:
    employer, seeker, other = [await register(client, role) for role in ("employer", "job_seeker", "job_seeker")]
    first = await create_company(client, employer, name="Lucy Coffee")
    second = await create_company(client, employer)
    await create_job(client, employer, first["id"])
    await create_job(client, employer, first["id"], publish=False)

    for company in (first, second, first):  # twice does no harm
        assert await follow(client, seeker, company["id"]) == 204
    companies = await followed(client, seeker)
    assert [company["id"] for company in companies] == [second["id"], first["id"]]
    assert (companies[1]["name"], companies[1]["open_jobs"]) == ("Lucy Coffee", 1)
    assert "registration_number" not in companies[1]
    assert await followed(client, other) == []

    # A suspended company disappears, and can't be followed.
    await execute("UPDATE companies SET is_active = false WHERE id = :id", id=second["id"])
    assert [company["id"] for company in await followed(client, seeker)] == [first["id"]]
    assert await follow(client, other, second["id"]) == 404
    assert await follow(client, other, str(uuid.uuid4())) == 404

    address = f"{API}/companies/{first['id']}/follow"
    for _ in range(2):
        assert (await client.delete(address, headers=seeker.headers)).status_code == 204
    assert await followed(client, seeker) == []

    assert await follow(client, employer, first["id"]) == 403
    assert (await client.put(address)).status_code == 401


async def test_there_is_a_limit(client: AsyncClient, monkeypatch) -> None:
    monkeypatch.setattr(company_service, "MAX_FOLLOWED", 1)
    employer, seeker = await register(client, "employer"), await register(client)
    first, second = [await create_company(client, employer) for _ in range(2)]
    assert await follow(client, seeker, first["id"]) == 204
    assert await follow(client, seeker, first["id"]) == 204
    assert await follow(client, seeker, second["id"]) == 400


async def test_a_company_can_not_take_the_address_of_the_list(client: AsyncClient) -> None:
    company = await create_company(client, await register(client, "employer"), name="Followed")
    assert company["slug"].startswith("company-")


async def test_followers_hear_once_about_a_new_job(client: AsyncClient) -> None:
    employer = await register(client, "employer")
    company, rival = [await create_company(client, employer) for _ in range(2)]
    follower, searching, muted, blocked, stranger = [await register(client) for _ in range(5)]
    for seeker in (follower, searching, muted, blocked):
        assert await follow(client, seeker, company["id"]) == 204
    await follow(client, stranger, rival["id"])
    # The profile suits as well.
    await client.put(
        f"{API}/profiles/me/job-seeker", json={"title": "Accountant"}, headers=follower.headers
    )
    await client.post(
        f"{API}/saved-searches", json={"q": "accountant"}, headers=searching.headers
    )
    await client.put(
        f"{API}/users/me/notification-preferences", json={"new_jobs": False}, headers=muted.headers
    )
    await execute("UPDATE users SET is_active = false WHERE email = :email", email=blocked.email)

    await create_job(client, employer, company["id"])

    assert await titles(client, follower) == ["New job at a company you follow"]
    assert await titles(client, searching) == ["New job for your search"]
    assert await titles(client, muted) == []
    assert await titles(client, stranger) == []
    await execute("UPDATE users SET is_active = true WHERE email = :email", email=blocked.email)
    assert await titles(client, blocked) == []

"""One step for several applicants at once."""

import asyncio
import uuid

import pytest
from httpx import AsyncClient, Response

from app.core.config import settings
from tests.factories import (
    API,
    Account,
    apply,
    clean_database,
    create_company,
    create_job,
    register,
)


@pytest.fixture(autouse=True)
async def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    yield
    await clean_database()


@pytest.fixture
def emails(monkeypatch) -> list[str]:
    sent: list[str] = []

    async def send(*, to: str, subject: str, html: str) -> bool:
        sent.append(to)
        return True

    monkeypatch.setattr("app.services.notification_service.email_service.send_email", send)
    return sent


@pytest.fixture
async def employer(client: AsyncClient) -> Account:
    return await register(client, "employer")


@pytest.fixture
async def seekers(client: AsyncClient) -> list[Account]:
    return [await register(client) for _ in range(3)]


@pytest.fixture
async def ids(client: AsyncClient, employer: Account, seekers: list[Account]) -> list[str]:
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    return [(await apply(client, seeker, job["id"])).json()["id"] for seeker in seekers]


async def move(client: AsyncClient, account: Account, ids: list[str], status: str) -> Response:
    return await client.patch(
        f"{API}/applications/status",
        json={"application_ids": ids, "status": status},
        headers=account.headers,
    )


async def detail(client: AsyncClient, account: Account, application_id: str) -> dict:
    response = await client.get(f"{API}/applications/{application_id}", headers=account.headers)
    return response.json()


async def updates(client: AsyncClient, account: Account) -> list[str]:
    response = await client.get(f"{API}/notifications", headers=account.headers)
    return [
        item["body"] for item in response.json()["items"] if item["type"] == "application_status"
    ]


async def test_moves_those_that_can_and_tells_only_them(
    client: AsyncClient, employer: Account, seekers: list[Account], ids: list[str], emails
) -> None:
    first, second, third = ids
    assert (await move(client, employer, [first, second], "viewed")).json() == {
        "changed": sorted([first, second]), "skipped": []
    }
    emails.clear()

    # The third one was not reviewed yet, and can't be shortlisted.
    moved = await move(client, employer, ids, "shortlisted")

    assert moved.status_code == 200, moved.text
    assert moved.json() == {"changed": sorted([first, second]), "skipped": [third]}
    assert sorted(emails) == sorted([seekers[0].email, seekers[1].email])
    assert len(await updates(client, seekers[0])) == 2
    assert await updates(client, seekers[2]) == []
    seen = await detail(client, employer, first)
    assert [change["status"] for change in seen["status_changes"]] == [
        "applied", "viewed", "shortlisted"
    ]
    assert seen["viewed_at"]
    listed = await client.get(f"{API}/applications/company", headers=employer.headers)
    steps = {item["id"]: item["next_statuses"] for item in listed.json()["items"]}
    assert steps == {
        first: ["interviewed", "rejected"],
        second: ["interviewed", "rejected"],
        third: ["viewed", "rejected"],
    }


async def test_two_colleagues_at_once_tell_each_applicant_once(
    client: AsyncClient, employer: Account, seekers: list[Account], ids: list[str], emails
) -> None:
    emails.clear()
    one = {"json": {"status": "rejected"}, "headers": employer.headers}
    answers = await asyncio.gather(
        move(client, employer, ids, "rejected"),
        move(client, employer, ids[::-1], "rejected"),
        client.patch(f"{API}/applications/{ids[0]}/status", **one),
        client.patch(f"{API}/applications/{ids[0]}/status", **one),
    )
    assert {answer.status_code for answer in answers} <= {200, 400}
    assert sorted(emails) == sorted(seeker.email for seeker in seekers)
    for seeker, application_id in zip(seekers, ids, strict=True):
        assert len(await updates(client, seeker)) == 1
        seen = await detail(client, employer, application_id)
        assert [change["status"] for change in seen["status_changes"]] == ["applied", "rejected"]


async def test_changes_nothing_when_one_belongs_to_someone_else(
    client: AsyncClient, employer: Account, seekers: list[Account], ids: list[str]
) -> None:
    rival = await register(client, "employer")
    company = await create_company(client, rival)
    job = await create_job(client, rival, company["id"])
    foreign = (await apply(client, seekers[0], job["id"])).json()["id"]

    for account, chosen, status in (
        (employer, [*ids, foreign], 404),
        (employer, [*ids, str(uuid.uuid4())], 404),
        (rival, ids, 404),
        (seekers[0], [ids[0]], 403),
    ):
        assert (await move(client, account, chosen, "rejected")).status_code == status
    assert (await client.patch(f"{API}/applications/status", json={})).status_code == 401
    assert (await detail(client, employer, ids[0]))["status"] == "applied"
    assert (await detail(client, rival, foreign))["status"] == "applied"


@pytest.mark.parametrize(
    ("count", "status"), [(0, "rejected"), (101, "rejected"), (1, "hired"), (1, "interviewed")]
)
async def test_refuses_too_many_and_steps_that_need_a_decision_each(
    client: AsyncClient, employer: Account, count: int, status: str
) -> None:
    chosen = [str(uuid.uuid4()) for _ in range(count)]
    assert (await move(client, employer, chosen, status)).status_code == 422

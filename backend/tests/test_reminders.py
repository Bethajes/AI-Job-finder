"""Reminders of interviews, of jobs that close soon and of applicants who wait."""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.services.reminder_service import send_reminders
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
    await clean_database()  # reminders look at everyone's interviews
    yield
    await clean_database()


@pytest.fixture
def emails(monkeypatch) -> list[tuple[str, str]]:
    sent: list[tuple[str, str]] = []

    async def send(*, to: str, subject: str, html: str) -> bool:
        sent.append((to, subject))
        return True

    monkeypatch.setattr("app.services.notification_service.email_service.send_email", send)
    return sent


async def remind() -> int:
    async with AsyncSessionLocal() as session:
        return await send_reminders(session)


async def told(client: AsyncClient, account: Account, kind: str) -> list[dict]:
    response = await client.get(f"{API}/notifications", headers=account.headers)
    return [item for item in response.json()["items"] if item["type"] == kind]


def soon(**delay) -> datetime:
    return datetime.now(UTC) + timedelta(**delay)


async def test_both_sides_are_reminded_of_an_interview_once(client: AsyncClient, emails):
    employer, seeker = await register(client, "employer"), await register(client)
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    application = (await apply(client, seeker, job["id"])).json()
    for status in ("viewed", "shortlisted", "interviewed"):
        body = {"status": status}
        if status == "interviewed":
            body["interview_date"] = soon(hours=30).isoformat()
        response = await client.patch(
            f"{API}/applications/{application['id']}/status", json=body, headers=employer.headers
        )
        assert response.status_code == 200, response.text
    before = response.json()["updated_at"]
    emails.clear()

    assert await remind() == 0  # more than a day away
    await execute("UPDATE applications SET interview_date = :at", at=soon(hours=20))
    assert await remind() == 0  # invited a moment ago
    await execute("UPDATE applications SET interview_set_at = interview_set_at - interval '13 hours'")
    await execute("UPDATE applications SET status = 'rejected'")
    assert await remind() == 0
    await execute("UPDATE applications SET status = 'interviewed'")
    assert await remind() == 1
    assert await remind() == 0

    (for_seeker,) = await told(client, seeker, "interview_reminder")
    assert for_seeker["body"].startswith("Your interview for Accountant at Company")
    assert for_seeker["data"]["application_id"] == application["id"]
    (for_employer,) = await told(client, employer, "interview_reminder")
    assert for_employer["body"].startswith("Interview with Abebe Kebede for Accountant")
    assert sorted(to for to, _ in emails) == sorted([seeker.email, employer.email])
    response = await client.get(
        f"{API}/applications/{application['id']}", headers=seeker.headers
    )
    assert response.json()["updated_at"] == before


async def test_saved_jobs_that_close_soon(client: AsyncClient, emails):
    employer, saver, applicant = (
        await register(client, "employer"),
        await register(client),
        await register(client),
    )
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    for seeker in (saver, applicant):
        response = await client.post(f"{API}/saved-jobs/{job['id']}", headers=seeker.headers)
        assert response.status_code in (200, 201), response.text
    await apply(client, applicant, job["id"])

    assert await remind() == 0  # no deadline
    await execute("UPDATE jobs SET application_deadline = :at", at=soon(hours=40))
    assert await remind() == 0  # saved a moment ago
    await execute("UPDATE saved_jobs SET updated_at = updated_at - interval '13 hours'")
    await execute("UPDATE jobs SET is_hidden = true")
    assert await remind() == 0
    await execute("UPDATE jobs SET is_hidden = false")
    assert await remind() == 1
    assert await remind() == 0
    (reminder,) = await told(client, saver, "saved_job_closing")
    assert reminder["data"] == {"job_id": job["id"]}
    assert await told(client, applicant, "saved_job_closing") == []


async def test_employers_hear_once_that_their_job_closes(client: AsyncClient, emails):
    employer = await register(client, "employer")
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    assert await remind() == 0  # no deadline
    await execute("UPDATE jobs SET application_deadline = :at", at=soon(hours=40))
    assert await remind() == 0  # published a moment ago
    await execute("UPDATE jobs SET posted_date = posted_date - interval '13 hours'")
    assert await remind() == 1
    assert await remind() == 0
    (reminder,) = await told(client, employer, "own_job_closing")
    assert "Applicants so far: 0." in reminder["body"]
    assert reminder["data"] == {"job_id": job["id"]}

    await execute("UPDATE jobs SET application_deadline = :at", at=soon(hours=47))
    await execute("UPDATE jobs SET status = 'closed'")
    assert await remind() == 0
    await execute("UPDATE jobs SET status = 'published'")
    assert await remind() == 1  # a new deadline


async def test_employers_hear_that_applicants_wait(client: AsyncClient, emails):
    employer = await register(client, "employer")
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    first, second, third = [
        (await apply(client, await register(client), job["id"])).json()["id"] for _ in range(3)
    ]

    async def age(application: str, days: int) -> None:
        await execute(
            "UPDATE applications SET applied_at = :at WHERE id = :id",
            at=soon(days=-days),
            id=application,
        )

    emails.clear()
    assert await remind() == 0
    await age(first, 40)
    assert await remind() == 0  # too old to start with
    await age(second, 4)
    await execute("UPDATE companies SET is_active = false")
    assert await remind() == 0
    await execute("UPDATE companies SET is_active = true")
    assert await remind() == 1
    (reminder,) = await told(client, employer, "applicants_waiting")
    assert reminder["body"].endswith("more than three days: 2.")
    assert [to for to, _ in emails] == [employer.email]

    await age(third, 4)
    assert await remind() == 0  # not twice in a week
    await execute("UPDATE companies SET applicants_reminded_at = :at", at=soon(days=-8))
    await execute("UPDATE applications SET status = 'viewed' WHERE id = :id", id=third)
    await age(second, 12)
    assert await remind() == 0  # nobody whom the first reminder did not count
    await execute("UPDATE applications SET status = 'applied' WHERE id = :id", id=third)
    assert await remind() == 1

"""The time and place of an interview, and the answer of the applicant."""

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

TIME = "2030-01-07T07:00:00Z"
OTHER_TIME = "2030-01-08T11:30:00Z"


@pytest.fixture(autouse=True)
async def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    await clean_database()  # reminders look at everyone's interviews
    yield
    await clean_database()


@pytest.fixture
def emails(monkeypatch) -> list[tuple[str, str, str]]:
    sent: list[tuple[str, str, str]] = []

    async def send(*, to: str, subject: str, html: str) -> bool:
        sent.append((to, subject, html))
        return True

    monkeypatch.setattr("app.services.notification_service.email_service.send_email", send)
    return sent


async def invite(client: AsyncClient, **interview: str) -> tuple[Account, Account, str]:
    """An employer, a job seeker and an application at the interview stage."""
    employer, seeker = await register(client, "employer"), await register(client)
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    application = (await apply(client, seeker, job["id"])).json()
    url = f"{API}/applications/{application['id']}"
    for body in (
        {"status": "viewed"},
        {"status": "shortlisted"},
        {"status": "interviewed", **interview},
    ):
        response = await client.patch(f"{url}/status", json=body, headers=employer.headers)
        assert response.status_code == 200, response.text
    return employer, seeker, url


async def newest(client: AsyncClient, account: Account) -> dict:
    return (await client.get(f"{API}/notifications", headers=account.headers)).json()["items"][0]


async def test_the_invitation_says_where(client: AsyncClient, emails):
    place = "Bole, Edna Mall <3rd floor>"
    _, seeker, url = await invite(client, interview_date=TIME, interview_place=f"  {place} ")
    application = (await client.get(url, headers=seeker.headers)).json()
    assert application["interview_place"] == place
    assert application["interview_confirmed_at"] is None
    assert (await newest(client, seeker))["body"].endswith(f"Place: {place}")
    to, _, html = emails[-1]
    assert to == seeker.email
    assert "Bole, Edna Mall &lt;3rd floor&gt;" in html


async def test_a_change_is_told_and_must_be_confirmed_again(client: AsyncClient, emails):
    employer, seeker, url = await invite(client)
    seen = {"interview_date": TIME}

    async def confirm(body: dict = seen):
        return await client.post(f"{url}/interview/confirm", json=body, headers=seeker.headers)

    async def plan(**body):
        return await client.put(f"{url}/interview", json=body, headers=employer.headers)

    assert (await confirm()).status_code == 409  # no time yet
    response = await plan(interview_date=TIME, interview_place="Bole")
    assert response.status_code == 200, response.text
    assert (await newest(client, seeker))["title"] == "Your interview is planned"

    response = await confirm()
    assert response.status_code == 200, response.text
    assert response.json()["interview_confirmed_at"]
    assert "employer_notes" not in response.json()
    news = await newest(client, employer)
    assert (news["type"], news["title"]) == ("interview_confirmed", "Interview confirmed")
    assert news["body"].startswith("Abebe Kebede will come to the interview for Accountant")

    # Twice the same changes nothing, and tells nobody.
    emails.clear()
    await execute("DELETE FROM notifications")
    assert (await confirm()).status_code == 200
    response = await plan(interview_date="2030-01-07T10:00:00+03:00", interview_place="Bole")
    assert response.json()["interview_confirmed_at"]
    assert emails == []
    for account in (employer, seeker):
        response = await client.get(f"{API}/notifications", headers=account.headers)
        assert response.json()["items"] == []

    response = await plan(interview_date=OTHER_TIME, interview_place="https://meet.example/abc")
    assert response.json()["interview_confirmed_at"] is None
    news = await newest(client, seeker)
    assert news["type"] == "interview_changed"
    assert news["title"] == "Your interview has changed"
    assert "Tuesday 8 January 2030, 14:30" in news["body"]
    assert news["body"].endswith("Place: https://meet.example/abc")
    assert [(to, subject) for to, subject, _ in emails] == [
        (seeker.email, "Your interview has changed: Accountant")
    ]
    # The applicant still had the old time on the screen.
    response = await confirm()
    assert response.status_code == 409
    assert response.json()["detail"] == "The interview has changed. Look at the new time."
    assert (await confirm({"interview_date": OTHER_TIME})).status_code == 200


@pytest.mark.parametrize(
    ("body", "status", "problem"),
    [
        ({"interview_date": "2020-01-07T07:00:00Z"}, 400, "The interview must be in the future"),
        ({"interview_date": "2072-01-07T07:00:00Z"}, 400, "The interview must be within five years"),
        ({"interview_place": "Bole"}, 422, None),
        ({"interview_date": TIME, "interview_place": "x" * 301}, 422, None),
    ],
)
async def test_times_and_places_that_are_refused(client: AsyncClient, body, status, problem):
    employer, _, url = await invite(client)
    response = await client.put(f"{url}/interview", json=body, headers=employer.headers)
    assert response.status_code == status, response.text
    if problem:
        assert response.json()["detail"] == problem


async def test_only_the_two_sides_and_only_at_this_stage(client: AsyncClient):
    employer, seeker, url = await invite(client, interview_date=TIME)
    stranger, other_employer = await register(client), await register(client, "employer")
    plan, seen = {"interview_date": OTHER_TIME}, {"interview_date": TIME}
    for account, status in ((stranger, 403), (seeker, 403), (other_employer, 404)):
        response = await client.put(f"{url}/interview", json=plan, headers=account.headers)
        assert response.status_code == status
    for account in (stranger, employer, other_employer):
        response = await client.post(
            f"{url}/interview/confirm", json=seen, headers=account.headers
        )
        assert response.status_code == 404

    await execute("UPDATE applications SET interview_date = now() - interval '1 hour'")
    past = (await client.get(url, headers=seeker.headers)).json()["interview_date"]
    response = await client.post(
        f"{url}/interview/confirm", json={"interview_date": past}, headers=seeker.headers
    )
    assert (response.status_code, response.json()["detail"]) == (400, "This interview is over")

    response = await client.patch(
        f"{url}/status", json={"status": "rejected"}, headers=employer.headers
    )
    assert response.status_code == 200
    for response in (
        await client.put(f"{url}/interview", json=plan, headers=employer.headers),
        await client.post(f"{url}/interview/confirm", json=seen, headers=seeker.headers),
    ):
        assert response.status_code == 400
        assert response.json()["detail"] == "This application is not at the interview stage"


async def test_place_needs_a_time_in_the_invitation(client: AsyncClient):
    employer, _, url = await invite(client)
    response = await client.patch(
        f"{url}/status",
        json={"status": "interviewed", "interview_place": "Bole"},
        headers=employer.headers,
    )
    assert response.status_code == 422


async def test_the_next_interviews_come_first(client: AsyncClient):
    employer, _, url = await invite(client, interview_date=OTHER_TIME)
    first = await register(client)
    job = {"id": (await client.get(url, headers=employer.headers)).json()["job_id"]}
    sent = (await apply(client, first, job["id"])).json()
    await apply(client, await register(client), job["id"])  # no interview
    for body in (
        {"status": "viewed"},
        {"status": "shortlisted"},
        {"status": "interviewed", "interview_date": TIME},
    ):
        await client.patch(
            f"{API}/applications/{sent['id']}/status", json=body, headers=employer.headers
        )

    async def upcoming() -> list[str]:
        response = await client.get(
            f"{API}/applications/company",
            params={
                "upcoming_interviews": True, "sort_by": "interview_date", "sort_order": "asc"
            },
            headers=employer.headers,
        )
        assert response.status_code == 200, response.text
        return [item["id"] for item in response.json()["items"]]

    assert await upcoming() == [sent["id"], url.rsplit("/", 1)[1]]
    await execute(
        "UPDATE applications SET interview_date = now() - interval '2 hours' WHERE id = :id",
        id=sent["id"],
    )
    assert await upcoming() == [url.rsplit("/", 1)[1]]


async def test_a_changed_interview_is_reminded_of_again(client: AsyncClient, emails):
    async def remind() -> int:
        async with AsyncSessionLocal() as session:
            return await send_reminders(session)

    def soon(hours: int) -> str:
        return (datetime.now(UTC) + timedelta(hours=hours)).isoformat()

    async def told_long_ago() -> None:
        await execute("UPDATE applications SET interview_set_at = now() - interval '13 hours'")

    employer, seeker, url = await invite(client, interview_date=soon(20))
    await told_long_ago()
    assert await remind() == 1
    body = {"interview_date": soon(22), "interview_place": "Bole"}
    await client.put(f"{url}/interview", json=body, headers=employer.headers)
    assert await remind() == 0  # told a moment ago
    await told_long_ago()
    emails.clear()
    assert await remind() == 1
    mails = {to: html for to, _, html in emails}
    assert "Place: <strong>Bole</strong>" in mails[seeker.email]
    assert "Abebe Kebede has not confirmed yet." in mails[employer.email]

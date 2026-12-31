"""What each event tells whom, and job reports."""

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
    execute,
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
def pushes(monkeypatch) -> list[list[str]]:
    sent: list[list[str]] = []

    async def send(tokens, title, body, data=None):
        sent.append(sorted(tokens))
        return {"success_count": len(tokens), "failure_count": 0, "invalid_tokens": []}

    monkeypatch.setattr("app.services.notification_service.fcm.send_push_notification", send)
    return sent


async def inbox(client: AsyncClient, account: Account, **params) -> dict:
    response = await client.get(f"{API}/notifications", params=params, headers=account.headers)
    assert response.status_code == 200, response.text
    return response.json()


async def types(client: AsyncClient, account: Account) -> list[str]:
    return [item["type"] for item in (await inbox(client, account))["items"]]


async def add_device(client: AsyncClient, account: Account, token: str) -> None:
    response = await client.post(
        f"{API}/device-tokens",
        json={"device_token": token, "device_type": "android"},
        headers=account.headers,
    )
    assert response.status_code == 201, response.text


async def set_profile(client: AsyncClient, seeker: Account, **profile) -> None:
    response = await client.put(
        f"{API}/profiles/me/job-seeker", json=profile, headers=seeker.headers
    )
    assert response.status_code == 200, response.text


async def set_preferences(client: AsyncClient, account: Account, **preferences) -> None:
    response = await client.put(
        f"{API}/users/me/notification-preferences", json=preferences, headers=account.headers
    )
    assert response.status_code == 200, response.text


async def test_application_and_status_reach_both_sides(client: AsyncClient, emails, pushes):
    employer, seeker = await register(client, "employer"), await register(client)
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    await add_device(client, seeker, "phone")
    application = (await apply(client, seeker, job["id"])).json()

    assert await types(client, seeker) == ["application_sent"]
    received = await inbox(client, employer)
    assert received["unread"] == 1
    assert received["items"][0]["type"] == "new_application"
    assert received["items"][0]["data"]["application_id"] == application["id"]
    assert sorted(emails) == sorted([seeker.email, employer.email])
    assert pushes == [["phone"]]

    response = await client.patch(
        f"{API}/applications/{application['id']}/status",
        json={"status": "viewed"},
        headers=employer.headers,
    )
    assert response.status_code == 200, response.text
    newest = (await inbox(client, seeker))["items"][0]
    assert newest["type"] == "application_status"
    assert newest["data"]["status"] == "viewed"


async def test_muted_updates_stay_in_the_list_only(client: AsyncClient, emails, pushes):
    employer, seeker = await register(client, "employer"), await register(client)
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    application = (await apply(client, seeker, job["id"])).json()
    await add_device(client, seeker, "phone")
    await set_preferences(client, seeker, application_updates=False)
    emails.clear()
    await client.patch(
        f"{API}/applications/{application['id']}/status",
        json={"status": "rejected"},
        headers=employer.headers,
    )
    assert (await types(client, seeker))[0] == "application_status"
    assert emails == [] and pushes == []


async def test_reading_only_touches_your_own(client: AsyncClient):
    employer, seeker = await register(client, "employer"), await register(client)
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    await apply(client, seeker, job["id"])
    own = (await inbox(client, seeker))["items"][0]["id"]

    url = f"{API}/notifications/{own}/read"
    await client.post(url, headers=employer.headers)
    assert (await inbox(client, seeker))["unread"] == 1
    assert (await client.post(url, headers=seeker.headers)).json() == {"unread": 0}
    assert (await inbox(client, seeker, unread_only=True))["total"] == 0
    response = await client.post(f"{API}/notifications/read-all", headers=employer.headers)
    assert response.json() == {"unread": 0}
    assert (await client.get(f"{API}/notifications")).status_code == 401


async def test_job_alerts_match_skills_and_place(client: AsyncClient, pushes):
    employer = await register(client, "employer")
    company = await create_company(client, employer)
    match, far_away, unrelated, muted, empty = [await register(client) for _ in range(5)]
    await set_profile(client, match, skills=["Accounting"], city="Adama")
    await set_profile(client, far_away, title="Accountant", skills=[], city="Mekelle")
    await set_profile(client, unrelated, skills=["Welding"], city="Adama")
    await set_profile(client, muted, skills=["accounting"], city="Adama")
    await set_preferences(client, muted, new_jobs=False)
    await set_profile(client, empty, city="Adama")

    draft = await create_job(
        client, employer, company["id"], publish=False, title="Senior Accountant",
        requirements=["Accounting degree"], location="Adama",
    )
    assert await types(client, match) == []
    response = await client.patch(f"{API}/jobs/{draft['id']}/publish", headers=employer.headers)
    assert response.status_code == 200, response.text
    assert await types(client, match) == ["new_job"]
    for other in (far_away, unrelated, muted, empty):
        assert await types(client, other) == []

    await create_job(
        client, employer, company["id"], title="Accountant", location="Adama",
        work_arrangement="remote",
    )
    assert await types(client, far_away) == ["new_job"]


async def test_reports_queue_the_job_for_admins(client: AsyncClient, emails):
    employer, seeker, admin = (
        await register(client, "employer"), await register(client), await register(client, "admin")
    )
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    url = f"{API}/jobs/{job['id']}/report"
    body = {"reason": "asks-for-money", "details": "Wants 500 birr first"}

    assert (await client.post(url, json=body)).status_code == 401
    assert (await client.post(url, json=body, headers=employer.headers)).status_code == 400
    assert (
        await client.post(url, json={"reason": "other"}, headers=seeker.headers)
    ).status_code == 422
    assert (await client.post(url, json=body, headers=seeker.headers)).status_code == 201
    assert (await client.post(url, json=body, headers=seeker.headers)).status_code == 409

    for path in ("job-reports", "applications"):
        denied = await client.get(f"{API}/admin/{path}", headers=employer.headers)
        assert denied.status_code == 403
    stats = await client.get(f"{API}/admin/stats", headers=admin.headers)
    assert stats.json()["open_reports"] == 1
    listed = await client.get(
        f"{API}/admin/job-reports", params={"status": "open"}, headers=admin.headers
    )
    report = listed.json()["items"][0]
    assert report["reporter_email"] == seeker.email
    assert report["job_title"] == job["title"]

    # The employer learns that the job is gone, not who reported it.
    await client.patch(
        f"{API}/admin/jobs/{job['id']}/moderate",
        json={"action": "hide", "admin_notes": "Asks for money"},
        headers=admin.headers,
    )
    told = (await inbox(client, employer))["items"][0]
    assert told["type"] == "job_moderated" and "Asks for money" in told["body"]
    assert seeker.email not in str(told)

    closed = await client.patch(
        f"{API}/admin/job-reports/{report['id']}",
        json={"status": "resolved"},
        headers=admin.headers,
    )
    assert closed.status_code == 200, closed.text
    assert closed.json()["status"] == "resolved" and closed.json()["job_is_hidden"] is True


async def test_admin_watches_applications_without_private_content(client: AsyncClient):
    employer, seeker, admin = (
        await register(client, "employer"), await register(client), await register(client, "admin")
    )
    company = await create_company(client, employer, name="100% Fresh")
    job = await create_job(client, employer, company["id"])
    await apply(client, seeker, job["id"], cover_letter="Private words")
    for search, expected in (("100%", 1), ("0%F", 0), ("Accountant", 1)):
        response = await client.get(
            f"{API}/admin/applications", params={"search": search}, headers=admin.headers
        )
        assert response.json()["total"] == expected, search
        assert "Private words" not in response.text


async def test_suspended_company_can_be_reactivated(client: AsyncClient):
    employer, admin = await register(client, "employer"), await register(client, "admin")
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    url = f"{API}/admin/companies/{company['id']}/reactivate"
    assert (await client.post(url, headers=admin.headers)).status_code == 400
    await execute("UPDATE companies SET is_active = false")
    assert (await client.get(f"{API}/jobs/{job['id']}")).status_code == 404
    assert (await client.post(url, headers=employer.headers)).status_code == 403
    assert (await client.post(url, headers=admin.headers)).json()["is_active"] is True
    assert (await client.get(f"{API}/jobs/{job['id']}")).status_code == 200


async def test_ready_check_reaches_the_database(client: AsyncClient):
    assert (await client.get(f"{API}/health/ready")).json() == {"status": "ok"}


async def test_interview_invitation_tells_the_time(client: AsyncClient):
    employer, seeker = await register(client, "employer"), await register(client)
    job = await create_job(client, employer, (await create_company(client, employer))["id"])
    application = (await apply(client, seeker, job["id"])).json()
    for body in (
        {"status": "viewed"},
        {"status": "shortlisted"},
        {"status": "interviewed", "interview_date": "2030-01-07T07:00:00Z"},
    ):
        response = await client.patch(
            f"{API}/applications/{application['id']}/status", json=body, headers=employer.headers
        )
        assert response.status_code == 200, response.text
    newest = (await inbox(client, seeker))["items"][0]
    assert "Monday 7 January 2030, 10:00" in newest["body"]

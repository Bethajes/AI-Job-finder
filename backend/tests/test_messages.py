"""The conversation inside an application: who takes part, limits and reports."""

import uuid

import pytest
from httpx import AsyncClient

from app.core import rate_limit
from app.core.config import settings
from tests.factories import (
    API,
    PASSWORD,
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
def emails(monkeypatch) -> list[tuple[str, str]]:
    sent: list[tuple[str, str]] = []

    async def send(*, to: str, subject: str, html: str) -> bool:
        sent.append((to, html))
        return True

    monkeypatch.setattr("app.services.notification_service.email_service.send_email", send)
    return sent


class Chat:
    def __init__(self, client: AsyncClient, employer: Account, seeker: Account, ids: dict) -> None:
        self.client, self.employer, self.seeker = client, employer, seeker
        self.id, self.job_id, self.company_id = ids["id"], ids["job"], ids["company"]
        self.url = f"{API}/applications/{self.id}/messages"

    async def send(self, account: Account, body: str = "Hello"):
        return await self.client.post(self.url, json={"body": body}, headers=account.headers)

    async def read(self, account: Account, **params) -> dict:
        response = await self.client.get(self.url, params=params, headers=account.headers)
        assert response.status_code == 200, response.text
        return response.json()

    async def mark_read(self, account: Account) -> None:
        response = await self.client.post(f"{self.url}/read", headers=account.headers)
        assert response.status_code == 204, response.text

    async def report(self, account: Account, message_id: str, **body):
        return await self.client.post(
            f"{self.url}/{message_id}/report",
            json={"reason": "asks-for-money", **body},
            headers=account.headers,
        )

    async def unread(self, account: Account) -> tuple[int, int]:
        """In the list and in the details."""
        mine = "me" if account is self.seeker else "company"
        listed = await self.client.get(f"{API}/applications/{mine}", headers=account.headers)
        details = await self.client.get(f"{API}/applications/{self.id}", headers=account.headers)
        return listed.json()["items"][0]["unread_messages"], details.json()["unread_messages"]


@pytest.fixture
async def chat(client: AsyncClient, emails) -> Chat:
    employer, seeker = await register(client, "employer"), await register(client)
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    application = (await apply(client, seeker, job["id"])).json()
    emails.clear()
    ids = {"id": application["id"], "job": job["id"], "company": company["id"]}
    return Chat(client, employer, seeker, ids)


async def new_messages(chat: Chat, account: Account) -> int:
    response = await chat.client.get(f"{API}/notifications", headers=account.headers)
    return sum(item["type"] == "new_message" for item in response.json()["items"])


async def test_both_sides_write_and_see_what_is_unread(chat: Chat):
    sent = await chat.send(chat.employer, "  Can you come on Monday?  ")
    assert sent.status_code == 201, sent.text
    assert sent.json()["body"] == "Can you come on Monday?"
    assert sent.json()["from_applicant"] is False and sent.json()["read_at"] is None
    assert await chat.unread(chat.seeker) == (1, 1)
    assert await chat.unread(chat.employer) == (0, 0)

    await chat.mark_read(chat.seeker)
    assert await chat.unread(chat.seeker) == (0, 0)
    assert (await chat.read(chat.employer))["items"][0]["read_at"]

    assert (await chat.send(chat.seeker, "Yes")).json()["from_applicant"] is True
    conversation = await chat.read(chat.employer)
    assert [item["body"] for item in conversation["items"]] == ["Yes", "Can you come on Monday?"]
    assert conversation["items"][0]["sender_name"] == "Abebe Kebede"
    assert conversation["can_write"] is True
    # Looking is not reading: the app says so when the messages were on the screen.
    assert await chat.unread(chat.employer) == (1, 1)
    await chat.send(chat.employer, "Good")
    assert await chat.unread(chat.employer) == (0, 0)

    page = await chat.read(chat.seeker, page=2, limit=2)
    assert [item["body"] for item in page["items"]] == ["Can you come on Monday?"]
    assert (page["total"], page["has_next"]) == (3, False)


async def test_nobody_else_gets_in(chat: Chat):
    message_id = (await chat.send(chat.seeker)).json()["id"]
    other_employer = await register(chat.client, "employer")
    await create_company(chat.client, other_employer)
    outsiders = [
        await register(chat.client),
        other_employer,
        await register(chat.client, "admin"),
    ]
    for outsider in outsiders:
        for response in (
            await chat.client.get(chat.url, headers=outsider.headers),
            await chat.send(outsider),
            await chat.client.post(f"{chat.url}/read", headers=outsider.headers),
            await chat.report(outsider, message_id),
        ):
            assert response.status_code == 404, response.text
    assert (await chat.read(chat.seeker))["total"] == 1


async def test_a_colleague_takes_part_and_the_company_keeps_the_message(chat: Chat, emails):
    colleague = await register(chat.client, "employer", first_name="Sara")
    await execute(
        "INSERT INTO company_members (company_id, user_id) "
        "SELECT CAST(:c AS uuid), id FROM users WHERE email = :e",
        c=chat.company_id,
        e=colleague.email,
    )
    await chat.send(chat.seeker)
    assert sorted(to for to, _ in emails) == sorted([chat.employer.email, colleague.email])
    assert (await chat.send(colleague, "Hi")).json()["sender_name"] == "Sara Kebede"

    response = await chat.client.request(
        "DELETE", f"{API}/users/me", json={"password": PASSWORD}, headers=colleague.headers
    )
    assert response.status_code == 204, response.text
    newest = (await chat.read(chat.seeker))["items"][0]
    assert (newest["body"], newest["sender_name"]) == ("Hi", None)


@pytest.mark.parametrize("body", ["", "   ", "x" * 2001])
async def test_messages_need_a_sensible_length(chat: Chat, body: str):
    assert (await chat.send(chat.seeker, body)).status_code == 422


async def test_closed_conversations_can_only_be_read(chat: Chat):
    await chat.send(chat.employer)
    for closed in (
        "UPDATE applications SET status = 'rejected' WHERE id = CAST(:id AS uuid)",
        "UPDATE applications SET status = 'withdrawn' WHERE id = CAST(:id AS uuid)",
    ):
        await execute(closed, id=chat.id)
        conversation = await chat.read(chat.seeker)
        assert (conversation["total"], conversation["can_write"]) == (1, False)
        assert (await chat.send(chat.employer)).status_code == 400
        assert (await chat.send(chat.seeker)).status_code == 400
    await execute("UPDATE applications SET status = 'hired' WHERE id = CAST(:id AS uuid)", id=chat.id)
    assert (await chat.send(chat.seeker)).status_code == 201
    await execute("UPDATE companies SET is_active = false WHERE id = CAST(:id AS uuid)", id=chat.company_id)
    assert (await chat.send(chat.employer)).status_code == 400


async def test_several_messages_are_announced_once_until_read(chat: Chat, emails):
    for body in ("Hello", "My secret question", "Are you there?"):
        await chat.send(chat.employer, body)
    assert await new_messages(chat, chat.seeker) == 1
    assert [to for to, _ in emails] == [chat.seeker.email]
    assert "Hello" not in emails[0][1]

    async def unread_news() -> int:
        response = await chat.client.get(f"{API}/notifications", headers=chat.seeker.headers)
        return response.json()["unread"]

    before = await unread_news()
    await chat.mark_read(chat.seeker)
    assert await unread_news() == before - 1
    await chat.send(chat.employer)
    assert await new_messages(chat, chat.seeker) == 2
    await execute("UPDATE application_messages SET created_at = created_at - interval '2 hours'")
    await chat.send(chat.employer)
    assert await new_messages(chat, chat.seeker) == 3
    assert await new_messages(chat, chat.employer) == 0


async def test_sending_is_limited_for_each_person(chat: Chat, monkeypatch):
    monkeypatch.setattr(settings, "ENABLE_RATE_LIMIT", True)
    monkeypatch.setattr(settings, "MESSAGE_RATE_LIMIT_REQUESTS", 2)
    monkeypatch.setattr(rate_limit, "_redis", lambda: None)
    statuses = [(await chat.send(chat.employer)).status_code for _ in range(3)]
    assert statuses == [201, 201, 429]
    assert (await chat.send(chat.seeker)).status_code == 201


async def test_a_message_goes_with_the_applicants_account(chat: Chat):
    await chat.send(chat.seeker)
    response = await chat.client.request(
        "DELETE", f"{API}/users/me", json={"password": PASSWORD}, headers=chat.seeker.headers
    )
    assert response.status_code == 204, response.text
    assert (await chat.client.get(chat.url, headers=chat.employer.headers)).status_code == 404


async def test_reports_show_administrators_one_message(chat: Chat):
    await chat.send(chat.seeker, "A private answer")
    bad = (await chat.send(chat.employer, "Send 500 birr first")).json()["id"]
    assert (await chat.report(chat.employer, bad)).status_code == 400
    assert (await chat.report(chat.seeker, bad, reason="other")).status_code == 422
    assert (await chat.report(chat.seeker, str(uuid.uuid4()))).status_code == 404
    assert (await chat.report(chat.seeker, bad, details="Wants money")).status_code == 201
    assert (await chat.report(chat.seeker, bad)).status_code == 409
    # The side that wrote it is not told.
    assert (await chat.read(chat.seeker))["items"][0]["is_reported"] is True
    assert (await chat.read(chat.employer))["items"][0]["is_reported"] is False

    admin = await register(chat.client, "admin")
    url = f"{API}/admin/message-reports"
    listed = await chat.client.get(url, params={"status": "open"}, headers=admin.headers)
    assert "A private answer" not in listed.text
    (report,) = listed.json()["items"]
    assert report["message"] == "Send 500 birr first"
    assert (report["sender_email"], report["reporter_email"]) == (
        chat.employer.email,
        chat.seeker.email,
    )
    stats = await chat.client.get(f"{API}/admin/stats", headers=admin.headers)
    assert '"open_message_reports":1' in stats.text

    async def review(**body):
        return await chat.client.patch(f"{url}/{report['id']}", json=body, headers=admin.headers)

    assert (await review(status="dismissed", remove_message=True)).status_code == 422
    reviewed = await review(status="resolved", remove_message=True, admin_notes="Scam")
    assert reviewed.status_code == 200, reviewed.text
    assert reviewed.json()["message_is_removed"] is True
    for side in (chat.seeker, chat.employer):
        newest = (await chat.read(side))["items"][0]
        assert (newest["body"], newest["is_removed"]) == (None, True)
    listed = await chat.client.get(url, params={"status": "open"}, headers=admin.headers)
    assert listed.json()["total"] == 0
    assert (await chat.client.patch(f"{url}/{uuid.uuid4()}", json={"status": "dismissed"}, headers=admin.headers)).status_code == 404


async def test_each_side_can_block_and_only_take_back_its_own(chat: Chat, client: AsyncClient):
    async def block(account: Account, method: str = "PUT") -> None:
        response = await client.request(method, f"{chat.url}/block", headers=account.headers)
        assert response.status_code == 204, response.text

    await block(chat.seeker)
    await block(chat.seeker)  # twice does no harm
    for account in (chat.employer, chat.seeker):
        assert (await chat.send(account)).status_code == 400
    assert (await chat.read(chat.seeker))["is_blocked"] is True
    theirs = await chat.read(chat.employer)
    assert (theirs["can_write"], theirs["is_blocked"]) == (False, False)

    # It holds for the person's other applications to the company, and for nobody else.
    job = await create_job(client, chat.employer, chat.company_id)
    other = (await apply(client, chat.seeker, job["id"])).json()["id"]
    stranger = (await apply(client, await register(client), job["id"])).json()["id"]
    for id_, status in ((other, 400), (stranger, 201)):
        response = await client.post(
            f"{API}/applications/{id_}/messages",
            json={"body": "Hello"},
            headers=chat.employer.headers,
        )
        assert response.status_code == status, response.text

    await block(chat.employer, "DELETE")
    assert (await chat.send(chat.employer)).status_code == 400
    await block(chat.employer)
    await block(chat.seeker, "DELETE")
    assert (await chat.send(chat.seeker)).status_code == 400
    await block(chat.employer, "DELETE")
    assert (await chat.send(chat.seeker)).status_code == 201

    outsider = await register(client)
    response = await client.put(f"{chat.url}/block", headers=outsider.headers)
    assert response.status_code == 404

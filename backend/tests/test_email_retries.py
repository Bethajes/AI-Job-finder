"""Emails that the provider does not take at once."""

from datetime import UTC, datetime, timedelta

import httpx
import pytest
from httpx import AsyncClient
from sqlalchemy import select, update

from app.core.database import AsyncSessionLocal
from app.models.unsent_email import UnsentEmail
from app.services import email_service as module
from app.services.email_service import EmailService
from tests.factories import API, PASSWORD, execute, register

MESSAGE = {"to": "sara@example.com", "subject": "New job", "html": "<p>Hi</p>"}


class Provider:
    """Answers with the given statuses in turn; None is a lost connection."""

    def __init__(self, *answers: int | None) -> None:
        self.answers = list(answers)
        self.keys: list[str] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.keys.append(request.headers["Idempotency-Key"])
        answer = self.answers.pop(0)
        if answer is None:
            raise httpx.ConnectError("down")
        return httpx.Response(answer, json={})


def service(provider: Provider) -> EmailService:
    emails = EmailService()
    emails.api_key = "re_test"
    emails._client = httpx.AsyncClient(
        base_url="https://mail.test", transport=httpx.MockTransport(provider)
    )
    return emails


async def waiting() -> list[UnsentEmail]:
    async with AsyncSessionLocal() as session:
        return list(await session.scalars(select(UnsentEmail)))


async def send_waiting(emails: EmailService) -> int:
    async with AsyncSessionLocal() as session:
        return await emails.send_waiting(session)


async def make_due(**values) -> None:
    async with AsyncSessionLocal() as session:
        await session.execute(update(UnsentEmail).values(next_attempt_at=datetime.now(UTC), **values))
        await session.commit()


@pytest.fixture(autouse=True)
async def empty():
    await execute("DELETE FROM unsent_emails")
    yield
    await execute("DELETE FROM unsent_emails")


async def test_is_sent_later_and_only_once() -> None:
    provider = Provider(None, 503, 200)
    emails = service(provider)

    assert await emails.send_email(**MESSAGE)
    assert await send_waiting(emails) == 0 and len(provider.keys) == 1  # not its turn yet
    await make_due()
    assert await send_waiting(emails) == 0
    (email,) = await waiting()
    assert email.attempts == 2
    assert email.next_attempt_at > datetime.now(UTC) + timedelta(minutes=15)
    await make_due()
    assert await send_waiting(emails) == 1

    assert await waiting() == []
    assert len(set(provider.keys)) == 1  # the provider can tell that it is the same email


@pytest.mark.parametrize(("status", "kept"), [(422, 0), (429, 1), (403, 1), (200, 0)])
async def test_only_keeps_what_can_still_succeed(status: int, kept: int) -> None:
    assert await service(Provider(status)).send_email(**MESSAGE) is (status != 422)
    assert len(await waiting()) == kept


async def test_gives_up_after_a_day() -> None:
    emails = service(Provider(500))
    await emails.send_email(**MESSAGE)
    await make_due(created_at=datetime.now(UTC) - timedelta(hours=25))
    assert await send_waiting(emails) == 0
    assert await waiting() == []


async def test_links_that_open_an_account_are_never_stored(monkeypatch) -> None:
    monkeypatch.setattr(module, "PRIVATE_WAITS", (0, 0))
    assert await service(Provider(500, 200)).send_private_email(**MESSAGE)
    assert not await service(Provider(500, 500, None)).send_private_email(**MESSAGE)
    assert await waiting() == []


async def test_deleting_the_account_removes_its_emails(client: AsyncClient) -> None:
    account = await register(client)
    emails = service(Provider(500, 500))
    await emails.send_email(**{**MESSAGE, "to": account.email})
    await emails.send_email(**MESSAGE)

    response = await client.request(
        "DELETE", f"{API}/users/me", json={"password": PASSWORD}, headers=account.headers
    )

    assert response.status_code == 204
    assert [email.recipient for email in await waiting()] == [MESSAGE["to"]]

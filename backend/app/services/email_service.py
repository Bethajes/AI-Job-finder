import asyncio
import enum
import logging
import re
import uuid
from datetime import UTC, datetime, timedelta

import httpx
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.unsent_email import UnsentEmail

logger = logging.getLogger(__name__)

RESEND_BASE_URL = "https://api.resend.com"
USER_AGENT = "jobfinder/1.0"

# The wait doubles each time: 10 minutes, 20, 40…
FIRST_WAIT = timedelta(minutes=10)
# Resend recognizes a repeated email by its key for just as long.
KEEP_FOR = timedelta(hours=24)
BATCH = 50
PRIVATE_WAITS = (2, 8)
# The email itself is wrong. Anything else can pass: an outage, a limit, or a
# key or domain that is not set up yet.
BAD_EMAIL = (400, 413, 422)


class Result(enum.Enum):
    SENT = "sent"
    LATER = "later"
    REFUSED = "refused"



class EmailService:
    def __init__(self) -> None:
        self.api_key = settings.RESEND_API_KEY
        self.from_email = settings.EMAIL_FROM
        self._client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                base_url=RESEND_BASE_URL,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "User-Agent": USER_AGENT,
                },
                timeout=30.0,
            )
        return self._client

    async def send_email(self, *, to: str, subject: str, html: str) -> bool:
        """Send, or keep it to try again for a day. False means that it is lost."""
        email = UnsentEmail(id=uuid.uuid4(), recipient=to, subject=subject, html=html)
        result = await self._send(email)
        if result is Result.LATER:
            email.next_attempt_at = datetime.now(UTC) + FIRST_WAIT
            async with AsyncSessionLocal() as session:
                session.add(email)
                await session.commit()
        return result is not Result.REFUSED

    async def send_private_email(self, *, to: str, subject: str, html: str) -> bool:
        """For links that open an account. They must not lie around in the
        database, so it only tries again for a few seconds."""
        email = UnsentEmail(id=uuid.uuid4(), recipient=to, subject=subject, html=html)
        result = await self._send(email)
        for wait in PRIVATE_WAITS:
            if result is not Result.LATER:
                break
            await asyncio.sleep(wait)
            result = await self._send(email)
        return result is Result.SENT

    async def send_waiting(self, session: AsyncSession) -> int:
        """Try the emails whose turn it is again. Returns how many were sent."""
        now = datetime.now(UTC)
        await session.execute(delete(UnsentEmail).where(UnsentEmail.created_at < now - KEEP_FOR))
        emails = (
            await session.scalars(
                select(UnsentEmail)
                .where(UnsentEmail.next_attempt_at <= now)
                .order_by(UnsentEmail.next_attempt_at)
                .limit(BATCH)
                .with_for_update(skip_locked=True)
            )
        ).all()
        # The next turn is set first, so that no other worker takes the same ones.
        for email in emails:
            email.next_attempt_at = now + FIRST_WAIT * 2**email.attempts
            email.attempts += 1
        await session.commit()
        sent = 0
        for email in emails:
            result = await self._send(email)
            if result is not Result.LATER:
                await session.execute(delete(UnsentEmail).where(UnsentEmail.id == email.id))
                await session.commit()
            sent += result is Result.SENT
        return sent

    async def _send(self, email: UnsentEmail) -> Result:
        if not self.api_key or self.api_key.startswith("re_dev"):
            if settings.is_production:
                logger.error("Email not sent: RESEND_API_KEY is not set (subject=%s)", email.subject)
                return Result.REFUSED
            # Links are logged so that verification and reset work locally.
            links = sorted(set(re.findall(r'href="([^"]+)"', email.html)))
            logger.warning(
                "Email (not sent, no API key) to=%s subject=%s links=%s",
                email.recipient, email.subject, links,
            )
            return Result.SENT

        client = await self._get_client()
        try:
            response = await client.post(
                "/emails",
                json={
                    "from": self.from_email,
                    "to": [email.recipient],
                    "subject": email.subject,
                    "html": email.html,
                },
                headers={"Idempotency-Key": str(email.id)},
            )
        except httpx.RequestError as exc:
            logger.error("Email request error error=%s", exc)
            return Result.LATER
        if response.is_success:
            logger.info("Email sent subject=%s", email.subject)
            return Result.SENT
        logger.error("Failed to send email status=%d body=%s", response.status_code, response.text)
        return Result.REFUSED if response.status_code in BAD_EMAIL else Result.LATER

    async def close(self) -> None:
        if self._client and not self._client.is_closed:
            await self._client.aclose()

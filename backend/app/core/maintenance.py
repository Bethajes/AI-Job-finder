"""Small recurring jobs that run inside the API process.

They are idempotent, so it does not matter that every worker runs them.
"""

import asyncio
import contextlib
import logging
from collections.abc import AsyncIterator

from fastapi import FastAPI

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.repositories.auth_session_repository import AuthSessionRepository
from app.repositories.job_repository import JobRepository

logger = logging.getLogger(__name__)

INTERVAL_SECONDS = 600


async def run_maintenance() -> None:
    async with AsyncSessionLocal() as session:
        expired_jobs = await JobRepository(session).expire_overdue_jobs()
        old_sessions = await AuthSessionRepository(session).delete_all_expired()
        await session.commit()
    if expired_jobs or old_sessions:
        logger.info("Maintenance: %d jobs expired, %d sessions removed", expired_jobs, old_sessions)


async def _loop() -> None:
    while True:
        try:
            await run_maintenance()
        except Exception:
            logger.exception("Maintenance failed; trying again later")
        await asyncio.sleep(INTERVAL_SECONDS)


@contextlib.asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    if settings.is_production:
        for missing in settings.missing_services:
            logger.warning("Not configured: %s", missing)
    task = asyncio.create_task(_loop())
    yield
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task

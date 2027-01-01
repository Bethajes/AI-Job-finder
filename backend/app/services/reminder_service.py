"""Reminds people of what is about to happen. Runs with the other recurring work."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.application_repository import ApplicationRepository
from app.repositories.job_repository import JobRepository
from app.repositories.saved_job_repository import SavedJobRepository
from app.services.notification_service import (
    remind_of_closing_job,
    remind_of_interview,
    remind_of_saved_job,
    remind_of_waiting_applicants,
)


async def send_reminders(session: AsyncSession) -> int:
    """A reminder is marked as sent before it goes out. If the process stops in
    between, one is lost, which is better than one every ten minutes."""
    applications = ApplicationRepository(session)
    claimed = [
        (remind_of_interview, await applications.claim_interview_reminders()),
        (remind_of_saved_job, await SavedJobRepository(session).claim_reminders()),
        (remind_of_closing_job, await JobRepository(session).claim_closing_reminders()),
        (remind_of_waiting_applicants, await applications.claim_waiting_reminders()),
    ]
    await session.commit()
    for remind, ids in claimed:
        for id_ in ids:
            await remind(id_)
    return sum(len(ids) for _, ids in claimed)

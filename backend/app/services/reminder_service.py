"""Reminds people of what is about to happen. Runs with the other recurring work."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.application_repository import ApplicationRepository
from app.repositories.saved_job_repository import SavedJobRepository
from app.services.notification_service import remind_of_interview, remind_of_saved_job


async def send_reminders(session: AsyncSession) -> int:
    """A reminder is marked as sent before it goes out. If the process stops in
    between, one is lost, which is better than one every ten minutes."""
    interviews = await ApplicationRepository(session).claim_interview_reminders()
    saved_jobs = await SavedJobRepository(session).claim_reminders()
    await session.commit()
    for application_id in interviews:
        await remind_of_interview(application_id)
    for saved_job_id in saved_jobs:
        await remind_of_saved_job(saved_job_id)
    return len(interviews) + len(saved_jobs)

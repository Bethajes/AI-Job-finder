"""SavedJob CRUD operations (Week 7)."""

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.application import Application
from app.models.company import Company
from app.models.job import Job, JobStatus
from app.models.saved_job import SavedJob
from app.models.user import User

_LOAD_OPTIONS = (
    selectinload(SavedJob.job).selectinload(Job.company),
)


class SavedJobRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_saved_job(
        self, user_id: uuid.UUID, job_id: uuid.UUID
    ) -> SavedJob | None:
        result = await self.session.execute(
            select(SavedJob).where(
                SavedJob.user_id == user_id,
                SavedJob.job_id == job_id,
            )
        )
        return result.scalar_one_or_none()

    async def get_active_saved_job(
        self, user_id: uuid.UUID, job_id: uuid.UUID
    ) -> SavedJob | None:
        result = await self.session.execute(
            select(SavedJob).where(
                SavedJob.user_id == user_id,
                SavedJob.job_id == job_id,
                SavedJob.is_active.is_(True),
            )
        )
        return result.scalar_one_or_none()

    async def create(self, user_id: uuid.UUID, job_id: uuid.UUID) -> SavedJob:
        saved_job = SavedJob(user_id=user_id, job_id=job_id)
        self.session.add(saved_job)
        await self.session.flush()
        await self.session.refresh(saved_job)
        return saved_job

    async def reactivate(self, saved_job: SavedJob) -> SavedJob:
        saved_job.is_active = True
        await self.session.flush()
        return saved_job

    async def deactivate(self, saved_job: SavedJob) -> SavedJob:
        saved_job.is_active = False
        await self.session.flush()
        return saved_job

    async def list_for_user(
        self,
        *,
        user_id: uuid.UUID,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[Sequence[SavedJob], int]:
        conditions: list[Any] = [
            SavedJob.user_id == user_id,
            SavedJob.is_active.is_(True),
        ]

        total = await self._count(*conditions)

        result = await self.session.execute(
            select(SavedJob)
            .where(*conditions)
            .options(*_LOAD_OPTIONS)
            .order_by(SavedJob.created_at.desc(), SavedJob.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total

    async def claim_reminders(self) -> Sequence[uuid.UUID]:
        """Saved jobs that close within two days, once each, for people who did
        not apply and did not save the job just now."""
        now = datetime.now(UTC)
        closing = (
            select(Job.id)
            .join(Company, Company.id == Job.company_id)
            .where(
                Job.status == JobStatus.published,
                Job.is_hidden.is_(False),
                Company.is_active.is_(True),
                Job.application_deadline > now,
                Job.application_deadline <= now + timedelta(days=2),
            )
        )
        applied = (
            select(Application.id)
            .where(Application.job_id == SavedJob.job_id, Application.applicant_id == SavedJob.user_id)
            .exists()
        )
        result = await self.session.execute(
            update(SavedJob)
            .where(
                SavedJob.is_active.is_(True),
                SavedJob.reminded_at.is_(None),
                SavedJob.updated_at <= now - timedelta(hours=12),
                SavedJob.job_id.in_(closing),
                SavedJob.user_id.in_(select(User.id).where(User.is_active.is_(True))),
                ~applied,
            )
            .values(reminded_at=now, updated_at=SavedJob.updated_at)
            .returning(SavedJob.id)
            .execution_options(synchronize_session=False)
        )
        return result.scalars().all()

    async def get_for_reminder(self, saved_job_id: uuid.UUID) -> SavedJob | None:
        return await self.session.scalar(
            select(SavedJob)
            .where(SavedJob.id == saved_job_id)
            .options(
                selectinload(SavedJob.job).selectinload(Job.company), selectinload(SavedJob.user)
            )
        )

    async def _count(self, *conditions: Any) -> int:
        result = await self.session.execute(
            select(func.count(SavedJob.id)).where(*conditions)
        )
        return result.scalar_one()

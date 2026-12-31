import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import BadRequestException, ForbiddenException, NotFoundException
from app.dependencies.company import ensure_can_manage_job, verify_company_ownership
from app.models.application import Application
from app.models.job import Job, JobStatus, WorkArrangement
from app.models.job_seeker import JobSeekerProfile
from app.models.user import User, UserRole
from app.repositories.company_repository import CompanyRepository, escape_like
from app.repositories.job_repository import JobRepository, publicly_listed
from app.repositories.recommendation_repository import Recommendation, RecommendationRepository
from app.schemas.job import JobSearchFilters, OwnJobFilters


def _validate_salary_range(salary_min: Decimal | None, salary_max: Decimal | None) -> None:
    if salary_min is not None and salary_max is not None and salary_min > salary_max:
        raise BadRequestException(detail="The lowest salary is above the highest")


def _sync_remote(data: dict[str, Any]) -> None:
    """Keep the older `is_remote` flag and `work_arrangement` telling the same."""
    arrangement, is_remote = data.get("work_arrangement"), data.get("is_remote")
    if arrangement is None and is_remote is not None:
        arrangement = WorkArrangement.remote.value if is_remote else WorkArrangement.on_site.value
    if arrangement is not None:
        data["work_arrangement"] = arrangement
        data["is_remote"] = arrangement == WorkArrangement.remote.value


class JobService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repository = JobRepository(session)

    # ── Employer ────────────────────────────────────────────────────

    async def create_job(self, *, user: User, data: dict[str, Any]) -> Job:
        """New jobs start as drafts."""
        company = await verify_company_ownership(
            self.session, user=user, company_id=data.pop("company_id")
        )
        _sync_remote(data)
        data["industry"] = data.get("industry") or company.industry
        job = await self.repository.create(
            company_id=company.id, posted_by_id=user.id, status=JobStatus.draft, **data
        )
        await self.session.commit()
        return await self._reload(job.id)

    async def update_job(self, *, user: User, job_id: uuid.UUID, data: dict[str, Any]) -> Job:
        job = await self._get_owned_job(user=user, job_id=job_id)
        _validate_salary_range(
            data.get("salary_min", job.salary_min), data.get("salary_max", job.salary_max)
        )
        _sync_remote(data)
        await self.repository.update(job, **data)
        await self.session.commit()
        return await self._reload(job.id)

    async def publish_job(self, *, user: User, job_id: uuid.UUID) -> tuple[Job, bool]:
        """Publish or reopen. Returns the job and whether it is new to the public."""
        job = await self._get_owned_job(user=user, job_id=job_id)
        if job.is_hidden:
            raise ForbiddenException(
                detail="A moderator took this job down, so it cannot be published"
            )
        if job.status == JobStatus.published:
            raise BadRequestException(detail="Job is already published")
        if job.application_deadline is not None and job.application_deadline <= datetime.now(UTC):
            raise BadRequestException(
                detail="The application deadline has passed. Choose a new one first"
            )
        # Reopening keeps the first date, so it cannot be used to look new again.
        first_time = job.posted_date is None
        await self.repository.update(
            job,
            status=JobStatus.published,
            posted_date=job.posted_date or datetime.now(UTC),
            closing_date=None,
        )
        await self.session.commit()
        return await self._reload(job.id), first_time

    async def close_job(self, *, user: User, job_id: uuid.UUID) -> Job:
        job = await self._get_owned_job(user=user, job_id=job_id)
        if job.status == JobStatus.closed:
            raise BadRequestException(detail="Job is already closed")
        return await self._close(job)

    async def delete_job(self, *, user: User, job_id: uuid.UUID) -> Job | None:
        """Drafts are removed. Jobs that were public are closed instead, so that
        applicants keep their history. Returns the closed job, if any."""
        job = await self._get_owned_job(user=user, job_id=job_id)
        if job.posted_date is None:
            await self.repository.delete(job)
            await self.session.commit()
            return None
        return await self._close(job)

    async def list_own_jobs(
        self, *, user: User, filters: OwnJobFilters
    ) -> tuple[Sequence[Job], int]:
        return await self.repository.list_for_employer(
            user.id,
            company_id=filters.company_id,
            status=filters.status,
            q=filters.q,
            offset=(filters.page - 1) * filters.limit,
            limit=filters.limit,
        )

    # ── Everyone ────────────────────────────────────────────────────

    async def get_job_detail(
        self, job_id: uuid.UUID, *, viewer: User | None = None, include_related: bool = False
    ) -> tuple[Job, Sequence[Job]]:
        job = await self.get_visible_job(job_id, viewer)
        if viewer is None or viewer.role == UserRole.job_seeker:
            await self.repository.increment_views(job.id)
            await self.session.commit()
            job = await self._reload(job.id)
        related = await self.repository.find_related(job) if include_related else []
        return job, related

    async def get_visible_job(self, job_id: uuid.UUID, viewer: User | None) -> Job:
        job = await self.repository.get_by_id(job_id)
        if job is None or not await self._can_view(viewer, job):
            raise NotFoundException(detail="Job not found")
        return job

    async def search_jobs(
        self, filters: JobSearchFilters
    ) -> tuple[list[tuple[Job, float | None]], int, bool]:
        return await self.repository.search(filters)

    async def recommend_jobs(
        self, *, user: User, page: int, limit: int
    ) -> tuple[list[Recommendation], int, bool]:
        """Jobs that fit the profile. The last value says that the profile has
        no profession and no skills, so there is nothing to compare with."""
        profile = await self.session.scalar(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user.id)
        )
        if profile is None or not (profile.title or profile.skills):
            return [], 0, True
        found, total = await RecommendationRepository(self.session).find(
            profile, offset=(page - 1) * limit, limit=limit
        )
        return found, total, False

    async def list_public_jobs(
        self,
        *,
        viewer: User | None = None,
        page: int = 1,
        page_size: int = 20,
        company_id: uuid.UUID | None = None,
        status: JobStatus | None = None,
        employment_type: str | None = None,
        experience_level: str | None = None,
        location: str | None = None,
        category: str | None = None,
        is_remote: bool | None = None,
        search: str | None = None,
    ) -> tuple[Sequence[Job], int]:
        if status in (None, JobStatus.published):
            conditions = publicly_listed()
        else:
            if viewer is None or company_id is None:
                raise ForbiddenException(
                    detail="Filtering by non-published statuses requires owning the company"
                )
            await verify_company_ownership(self.session, user=viewer, company_id=company_id)
            conditions = [Job.status == status]

        for column, value in (
            (Job.company_id, company_id),
            (Job.employment_type, employment_type),
            (Job.experience_level, experience_level),
        ):
            if value is not None:
                conditions.append(column == value)
        if category:
            conditions.append(func.lower(Job.category) == category.lower())
        if is_remote is not None:
            conditions.append(Job.is_remote.is_(is_remote))
        if location:
            conditions.append(Job.location.ilike(f"%{escape_like(location)}%"))
        if search:
            pattern = f"%{escape_like(search)}%"
            conditions.append(Job.title.ilike(pattern) | Job.description.ilike(pattern))
        return await self.repository.list_public(
            conditions, offset=(page - 1) * page_size, limit=page_size
        )

    # ── Helpers ─────────────────────────────────────────────────────

    async def _can_view(self, viewer: User | None, job: Job) -> bool:
        if viewer is not None and (
            viewer.role == UserRole.admin
            or await CompanyRepository(self.session).is_managed_by(job.company_id, viewer.id)
        ):
            return True
        if job.is_hidden or not job.company.is_active:
            return False
        if job.status == JobStatus.published:
            return True
        # Applicants can still read what they applied for after it closes.
        if viewer is None:
            return False
        applied = exists().where(
            Application.job_id == job.id, Application.applicant_id == viewer.id
        )
        return bool(await self.session.scalar(select(applied)))

    async def _close(self, job: Job) -> Job:
        await self.repository.update(
            job, status=JobStatus.closed, closing_date=job.closing_date or datetime.now(UTC)
        )
        await self.session.commit()
        return await self._reload(job.id)

    async def _get_owned_job(self, *, user: User, job_id: uuid.UUID) -> Job:
        job = await self.repository.get_by_id(job_id)
        if job is None:
            raise NotFoundException(detail="Job not found")
        await ensure_can_manage_job(self.session, user=user, job=job)
        return job

    async def _reload(self, job_id: uuid.UUID) -> Job:
        job = await self.repository.get_by_id(job_id)
        if job is None:  # pragma: no cover - the row was just written
            raise NotFoundException(detail="Job not found")
        return job

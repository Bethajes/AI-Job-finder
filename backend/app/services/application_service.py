import logging
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.enums import (
    EMPLOYER_STATUS_TRANSITIONS,
    TERMINAL_STATUSES,
    ApplicationSource,
    ApplicationStatus,
)
from app.core.exceptions import (
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
)
from app.core.storage import delete_quietly
from app.models.application import Application
from app.models.company import Company
from app.models.job import Job, JobStatus
from app.models.user import User, UserRole
from app.repositories.application_repository import ApplicationRepository
from app.repositories.company_repository import CompanyRepository
from app.repositories.message_repository import MessageRepository
from app.schemas.application import ApplicationsMoved
from app.services.resume_service import ResumeService, SentResume, read_legacy_resume

logger = logging.getLogger(__name__)


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _ensure_aware(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


def _interview_date(value: datetime) -> datetime:
    """In the future, and not in a year that someone typed wrongly."""
    moment, now = value if value.tzinfo is not None else value.replace(tzinfo=UTC), _utcnow()
    if moment <= now:
        raise BadRequestException(detail="The interview must be in the future")
    if moment > now + timedelta(days=5 * 365):
        raise BadRequestException(detail="The interview must be within five years")
    return moment


class ApplicationService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repository = ApplicationRepository(session)

    # ── Commands ────────────────────────────────────────────────────────

    async def submit_application(
        self,
        *,
        user: User,
        job_id: uuid.UUID,
        resume_file: UploadFile | None = None,
        resume_id: uuid.UUID | None = None,
        cover_letter: str | None = None,
        answers: dict[str, str] | None = None,
        source: ApplicationSource = ApplicationSource.WEB,
        ip_address: str | None = None,
    ) -> Application:
        """Record an application with a new CV, a saved one, or the default one."""
        if user.role != UserRole.job_seeker:
            raise ForbiddenException(detail="Only job seekers can apply to jobs")

        job = await self._get_open_job(job_id)

        existing = await self.repository.get_user_application_for_job(
            user.id, job.id
        )
        if existing is not None and existing.status not in (
            ApplicationStatus.REJECTED,
            ApplicationStatus.WITHDRAWN,
        ):
            raise ConflictException(
                detail=(
                    "You have already applied to this job. "
                    "You can re-apply only if your previous application "
                    "was rejected or withdrawn."
                )
            )

        answers = answers or {}
        if set(answers) != set(job.questions):
            if not answers:
                raise BadRequestException(detail="Answer the questions of the employer")
            raise ConflictException(detail="The employer changed the questions. Look at them again.")

        resumes = ResumeService(self.session)
        if resume_file is not None:
            resume = await resumes.upload(user, resume_file, commit=False)
        elif resume_id is not None:
            resume = await resumes.get_own(user, resume_id)
        else:
            resume = await resumes.repository.get_default(user.id)
            if resume is None:
                raise BadRequestException(detail="Add a CV to apply for this job")
        uploaded_key = resume.storage_key if resume_file is not None else None

        try:
            application = await self.repository.create(
                job_id=job.id,
                applicant_id=user.id,
                status=ApplicationStatus.APPLIED,
                cover_letter=(cover_letter or "").strip() or None,
                answers=[
                    {"question": question, "answer": answers[question]}
                    for question in job.questions
                ],
                resume_id=resume.id,
                source=source,
                ip_address=ip_address,
            )
            application_id = application.id
            await self.repository.record_status(application_id, ApplicationStatus.APPLIED)
            await self.repository.change_job_applications_count(job.id, 1)
            await self.session.commit()
        except IntegrityError as exc:  # two requests at once: the index lets one through
            await self.session.rollback()
            if uploaded_key:
                await delete_quietly(private=[uploaded_key])
            raise ConflictException(detail="You have already applied to this job") from exc
        logger.info("Application %s created for job=%s", application_id, job_id)
        return await self._refetch(application_id)

    async def update_application_status(
        self,
        *,
        user: User,
        application_id: uuid.UUID,
        data: dict[str, Any],
    ) -> Application:
        """Employer-driven status transition with validation and audit log."""
        await self.repository.lock(application_id)
        application = await self._get_application_managed_by(user, application_id)

        current_status: ApplicationStatus = ApplicationStatus(application.status)
        if isinstance(data["status"], ApplicationStatus):
            new_status = data["status"]
        else:
            new_status = ApplicationStatus(data["status"])

        if current_status == new_status:
            raise BadRequestException(
                detail=f"Application is already '{current_status.value}'"
            )

        allowed = EMPLOYER_STATUS_TRANSITIONS.get(current_status, set())
        if new_status not in allowed:
            raise BadRequestException(
                detail=(
                    f"Invalid status transition: '{current_status.value}' "
                    f"cannot move to '{new_status.value}'"
                )
            )

        fields: dict[str, Any] = {}
        if data.get("interview_date") is not None:
            fields["interview_date"] = _interview_date(data["interview_date"])
            fields["interview_place"] = data.get("interview_place")
            fields["interview_set_at"] = _utcnow()

        if data.get("employer_notes") is not None:
            fields["employer_notes"] = data["employer_notes"]

        await self._move(user, application, new_status, **fields)
        await self.session.commit()
        return await self._refetch(application_id)

    async def set_interview(
        self,
        *,
        user: User,
        application_id: uuid.UUID,
        interview_date: datetime,
        interview_place: str | None,
    ) -> tuple[Application, datetime | None, bool]:
        """Give an interview its time and place, or change them.

        Returns the application, the time before, and whether anything is new."""
        await self.repository.lock(application_id)
        application = await self._get_application_managed_by(user, application_id)
        self._ensure_interview_stage(application)
        before = application.interview_date
        new_date = _interview_date(interview_date)
        if (before, application.interview_place) == (new_date, interview_place):
            return await self._refetch_for_employer(application_id), before, False
        await self.repository.update(
            application,
            interview_date=new_date,
            interview_place=interview_place,
            interview_set_at=_utcnow(),
            interview_confirmed_at=None,
            interview_reminded_at=None,
        )
        await self.session.commit()
        return await self._refetch_for_employer(application_id), before, True

    async def confirm_interview(
        self, *, user: User, application_id: uuid.UUID, interview_date: datetime
    ) -> tuple[Application, bool]:
        """The applicant will come. Returns whether that is new.

        They say which time they saw, because the employer can have changed it."""
        await self.repository.lock(application_id)
        application = await self._get_application_of_applicant(user, application_id)
        self._ensure_interview_stage(application)
        if application.interview_date != _ensure_aware(interview_date):
            raise ConflictException(detail="The interview has changed. Look at the new time.")
        if application.interview_date <= _utcnow():
            raise BadRequestException(detail="This interview is over")
        if application.interview_confirmed_at is not None:
            await self._count_unread([application], is_applicant=True)
            return application, False
        await self.repository.update(application, interview_confirmed_at=_utcnow())
        await self.session.commit()
        application = await self._refetch(application_id)
        await self._count_unread([application], is_applicant=True)
        return application, True

    async def move_applications(
        self, *, user: User, application_ids: Sequence[uuid.UUID], status: ApplicationStatus
    ) -> ApplicationsMoved:
        """The same step for several applications. Those whose status does not allow
        it stay as they are, because a colleague can have changed them just before."""
        applications = await self.repository.lock_for_employer(user.id, application_ids)
        if len(applications) != len(set(application_ids)):
            raise NotFoundException(detail="Application not found")
        moved = ApplicationsMoved(changed=[], skipped=[])
        for application in applications:
            current_status = ApplicationStatus(application.status)
            if status in EMPLOYER_STATUS_TRANSITIONS.get(current_status, set()):
                await self._move(user, application, status)
                moved.changed.append(application.id)
            else:
                moved.skipped.append(application.id)
        await self.session.commit()
        return moved

    async def withdraw_application(
        self, *, user: User, application_id: uuid.UUID
    ) -> Application:
        """Applicant-initiated withdrawal from an active application."""
        await self.repository.lock(application_id)
        application = await self._get_application_of_applicant(user, application_id)

        current_status = ApplicationStatus(application.status)
        if current_status in TERMINAL_STATUSES:
            if current_status == ApplicationStatus.WITHDRAWN:
                raise BadRequestException(detail="Application is already withdrawn")
            raise BadRequestException(
                detail=(
                    f"A '{current_status.value}' application cannot be withdrawn"
                )
            )

        updated = await self.repository.update(
            application,
            status=ApplicationStatus.WITHDRAWN,
            status_change_count=application.status_change_count + 1,
        )
        await self.repository.record_status(application.id, ApplicationStatus.WITHDRAWN)
        await self.repository.change_job_applications_count(application.job_id, -1)
        await self.session.commit()
        logger.info(
            "APPLICATION_WITHDRAWN application=%s at=%s by_applicant=%s",
            application.id,
            _utcnow().isoformat(),
            user.id,
        )
        return await self._refetch(updated.id)

    # ── Queries ────────────────────────────────────────────────────────

    async def get_application_for_viewer(
        self, *, user: User, application_id: uuid.UUID
    ) -> tuple[Application, bool]:
        """Fetch an application the viewer may see.

        Returns ``(application, is_applicant)``. Job seekers only see their
        own applications; employers only those for jobs in their company.
        Everyone else gets a 404 (existence is not disclosed).
        """
        application = await self.repository.get_by_id(application_id)
        if application is None:
            raise NotFoundException(detail="Application not found")

        if application.applicant_id == user.id:
            await self._count_unread([application], is_applicant=True)
            return application, True
        if await self._user_manages_job(user, application):
            await self._count_unread([application], is_applicant=False)
            await self._match_skills([application])
            return application, False

        raise NotFoundException(detail="Application not found")

    async def get_resume(self, *, user: User, application_id: uuid.UUID) -> SentResume:
        """The CV sent with an application, for its applicant or the employer."""
        application, is_applicant = await self.get_application_for_viewer(
            user=user, application_id=application_id
        )
        if not is_applicant and application.status == ApplicationStatus.WITHDRAWN:
            raise ForbiddenException(
                detail="The applicant withdrew, so the CV is no longer available"
            )
        if application.resume is not None:
            contents = await ResumeService(self.session).read(application.resume)
            return SentResume(
                contents, application.resume.file_name, application.resume.content_type
            )
        return await read_legacy_resume(application.resume_url)

    async def list_my_applications(
        self,
        *,
        user: User,
        status: ApplicationStatus | None = None,
        applied_after: datetime | None = None,
        applied_before: datetime | None = None,
        job_title: str | None = None,
        page: int = 1,
        limit: int = 20,
    ) -> tuple[Sequence[Application], int]:
        self._validate_date_range(applied_after, applied_before)
        items, total = await self.repository.list_for_applicant(
            applicant_id=user.id,
            status=status,
            applied_after=_ensure_aware(applied_after),
            applied_before=_ensure_aware(applied_before),
            job_title=job_title,
            offset=(page - 1) * limit,
            limit=limit,
        )
        await self._count_unread(items, is_applicant=True)
        return items, total

    async def list_company_applications(
        self,
        *,
        user: User,
        company_id: uuid.UUID | None = None,
        job_id: uuid.UUID | None = None,
        status: ApplicationStatus | None = None,
        applicant: str | None = None,
        search: str | None = None,
        city: str | None = None,
        min_experience: int | None = None,
        applied_after: datetime | None = None,
        applied_before: datetime | None = None,
        upcoming_interviews: bool = False,
        sort_by: str = "applied_at",
        sort_order: str = "desc",
        page: int = 1,
        limit: int = 20,
    ) -> tuple[Sequence[Application], int]:
        """Applications to every company of this employer."""
        self._validate_date_range(applied_after, applied_before)
        items, total = await self.repository.list_for_employer(
            user_id=user.id,
            company_id=company_id,
            job_id=job_id,
            status=status,
            applicant=applicant,
            search=search,
            city=city,
            min_experience=min_experience,
            applied_after=_ensure_aware(applied_after),
            applied_before=_ensure_aware(applied_before),
            upcoming_interviews=upcoming_interviews,
            sort_by=sort_by,
            sort_order=sort_order,
            offset=(page - 1) * limit,
            limit=limit,
        )
        await self._count_unread(items, is_applicant=False)
        await self._match_skills(items)
        return items, total

    async def update_notes(
        self, *, user: User, application_id: uuid.UUID, notes: str | None
    ) -> Application:
        """Private notes of the employer. The applicant is not told."""
        application = await self._get_application_managed_by(user, application_id)
        await self.repository.update(application, employer_notes=notes or None)
        await self.session.commit()
        return await self._refetch_for_employer(application_id)

    async def summary_for_applicant(self, user: User) -> dict[str, int]:
        return await self.repository.count_by_status(Application.applicant_id == user.id)

    async def statistics_for_owner(
        self, user: User, company_id: uuid.UUID | None = None
    ) -> dict[str, Any]:
        return await self.repository.statistics_for_owner(user.id, company_id)

    # ── Helpers ─────────────────────────────────────────────────────────

    async def _move(
        self, user: User, application: Application, status: ApplicationStatus, **fields: Any
    ) -> None:
        """Change the status, with its line in the timeline and in the log."""
        before, changed_at = ApplicationStatus(application.status), _utcnow()
        if status == ApplicationStatus.VIEWED and application.viewed_at is None:
            fields["viewed_at"] = changed_at
        await self.repository.update(
            application,
            status=status,
            status_change_count=application.status_change_count + 1,
            **fields,
        )
        await self.repository.record_status(application.id, status)
        logger.info(
            "APPLICATION_STATUS_CHANGE application=%s job=%s '%s' -> '%s' at=%s by_employer=%s",
            application.id,
            application.job_id,
            before.value,
            status.value,
            changed_at.isoformat(),
            user.id,
        )

    async def _count_unread(
        self, applications: Sequence[Application], *, is_applicant: bool
    ) -> None:
        """Fill in `unread_messages` for the side that is looking."""
        counts = await MessageRepository(self.session).count_unread(
            [application.id for application in applications], from_applicant=not is_applicant
        )
        for application in applications:
            application.unread_messages = counts.get(application.id, 0)

    async def _match_skills(self, applications: Sequence[Application]) -> None:
        """Fill in `matching_skills`, for employers."""
        skills = await self.repository.matching_skills(
            [application.id for application in applications]
        )
        for application in applications:
            application.matching_skills = skills.get(application.id, [])

    async def _get_open_job(self, job_id: uuid.UUID) -> Job:
        result = await self.session.execute(
            select(Job)
            .where(Job.id == job_id)
            .options(selectinload(Job.company).selectinload(Company.owner))
        )
        job = result.scalar_one_or_none()
        if job is None:
            raise NotFoundException(detail="Job not found")
        if job.is_hidden or not job.company.is_active:
            raise NotFoundException(detail="Job not found")
        if job.status == JobStatus.published and not job.is_open:
            raise BadRequestException(detail="The application deadline for this job has passed")
        if not job.is_open:
            raise BadRequestException(detail="This job is not open for applications")
        return job

    async def _user_manages_job(self, user: User, application: Application) -> bool:
        if user.role != UserRole.employer:
            return False
        return await CompanyRepository(self.session).is_managed_by(
            application.job.company_id, user.id
        )

    async def _get_application_managed_by(
        self, user: User, application_id: uuid.UUID
    ) -> Application:
        application = await self.repository.get_by_id(application_id)
        if application is None:
            raise NotFoundException(detail="Application not found")
        if not await self._user_manages_job(user, application):
            raise NotFoundException(detail="Application not found")
        return application

    async def _get_application_of_applicant(
        self, user: User, application_id: uuid.UUID
    ) -> Application:
        application = await self.repository.get_by_id(application_id)
        if application is None or application.applicant_id != user.id:
            raise NotFoundException(detail="Application not found")
        return application

    @staticmethod
    def _ensure_interview_stage(application: Application) -> None:
        if application.status != ApplicationStatus.INTERVIEWED:
            raise BadRequestException(detail="This application is not at the interview stage")

    @staticmethod
    def _validate_date_range(
        applied_after: datetime | None, applied_before: datetime | None
    ) -> None:
        if applied_after is not None and applied_before is not None:
            if _ensure_aware(applied_after) > _ensure_aware(applied_before):
                raise BadRequestException(
                    detail="applied_from must be before applied_to"
                )

    async def _refetch(self, application_id: uuid.UUID) -> Application:
        """Reload an application with all relationships eagerly loaded."""
        application = await self.repository.get_by_id(application_id)
        if application is None:  # pragma: no cover - row was just written
            raise NotFoundException(detail="Application not found")
        return application

    async def _refetch_for_employer(self, application_id: uuid.UUID) -> Application:
        """With what `get_application_for_viewer` fills in for this side."""
        application = await self._refetch(application_id)
        await self._count_unread([application], is_applicant=False)
        await self._match_skills([application])
        return application

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.enums import AdminActionType, AdminResourceType, ApplicationStatus
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.models.application import Application
from app.models.company import Company
from app.models.job import Job
from app.models.job_report import JobReport, ReportReason, ReportStatus
from app.models.user import User
from app.repositories.company_repository import CompanyRepository, escape_like
from app.services.audit_service import AuditService
from app.services.job_service import JobService


class ReportService:
    """Reports from users, and what administrators do with them."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def report_job(
        self, *, user: User, job_id: uuid.UUID, reason: ReportReason, details: str | None
    ) -> None:
        job = await JobService(self.session).get_visible_job(job_id, user)
        if await CompanyRepository(self.session).is_managed_by(job.company_id, user.id):
            raise BadRequestException(detail="You cannot report your own job")
        # Puts the job in the moderation queue. It stays visible until someone looks.
        if not job.is_flagged:
            job.is_flagged = True
            job.flagged_at = datetime.now(UTC)
        self.session.add(
            JobReport(job_id=job.id, reporter_id=user.id, reason=reason, details=details or None)
        )
        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise ConflictException(detail="You have already reported this job") from exc

    async def list_reports(
        self, *, status: ReportStatus | None, page: int, limit: int
    ) -> tuple[Sequence[JobReport], int]:
        conditions = [JobReport.status == status] if status else []
        total = await self.session.scalar(select(func.count(JobReport.id)).where(*conditions))
        result = await self.session.execute(
            select(JobReport)
            .where(*conditions)
            .options(
                selectinload(JobReport.job).selectinload(Job.company),
                selectinload(JobReport.reporter),
            )
            .order_by(JobReport.created_at.desc(), JobReport.id)
            .offset((page - 1) * limit)
            .limit(limit)
        )
        return result.scalars().all(), total or 0

    async def review(
        self,
        *,
        admin: User,
        report_id: uuid.UUID,
        status: str,
        admin_notes: str | None,
        ip_address: str | None,
        user_agent: str | None,
    ) -> JobReport:
        result = await self.session.execute(
            select(JobReport)
            .where(JobReport.id == report_id)
            .options(
                selectinload(JobReport.job).selectinload(Job.company),
                selectinload(JobReport.reporter),
            )
        )
        report = result.scalar_one_or_none()
        if report is None:
            raise NotFoundException(detail="Report not found")
        before = str(report.status)
        report.status = ReportStatus(status)
        report.admin_notes = admin_notes
        report.reviewed_at = datetime.now(UTC)
        await self.session.flush()
        still_open = await self.session.scalar(
            select(func.count(JobReport.id)).where(
                JobReport.job_id == report.job_id, JobReport.status == ReportStatus.open
            )
        )
        if not still_open:
            report.job.is_flagged = False
        await AuditService(self.session).log(
            admin_id=admin.id,
            action_type=AdminActionType.REPORT_REVIEW,
            resource_type=AdminResourceType.REPORT,
            resource_id=report.id,
            changes={"status": [before, status]},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        await self.session.commit()
        return report

    async def list_applications(
        self,
        *,
        status: ApplicationStatus | None,
        search: str | None,
        page: int,
        limit: int,
    ) -> tuple[list[dict], int]:
        conditions = []
        if status:
            conditions.append(Application.status == status)
        if search:
            pattern = f"%{escape_like(search)}%"
            conditions.append(Job.title.ilike(pattern) | Company.name.ilike(pattern))
        source = (
            select(
                Application.id,
                Application.status,
                Application.applied_at,
                Application.updated_at,
                Job.id.label("job_id"),
                Job.title.label("job_title"),
                Company.name.label("company_name"),
                (User.first_name + " " + User.last_name).label("applicant_name"),
            )
            .join(Job, Job.id == Application.job_id)
            .join(Company, Company.id == Job.company_id)
            .join(User, User.id == Application.applicant_id)
            .where(*conditions)
        )
        total = await self.session.scalar(select(func.count()).select_from(source.subquery()))
        result = await self.session.execute(
            source.order_by(Application.applied_at.desc(), Application.id)
            .offset((page - 1) * limit)
            .limit(limit)
        )
        return [dict(row._mapping) for row in result.all()], total or 0

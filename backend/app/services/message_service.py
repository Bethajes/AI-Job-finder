import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import AdminActionType, AdminResourceType, ApplicationStatus
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.models.application import Application
from app.models.application_message import ApplicationMessage, MessageReport, MessageReportReason
from app.models.job_report import ReportStatus
from app.models.user import User
from app.repositories.message_repository import MessageRepository
from app.services.application_service import ApplicationService
from app.services.audit_service import AuditService

# Several messages in a row are announced once, until they are read.
QUIET_TIME = timedelta(hours=1)


def is_open(application: Application) -> bool:
    """People who were hired still have a first day to arrange. After a refusal or
    a withdrawal the conversation is over, but both sides can read it."""
    return (
        application.status not in (ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN)
        and application.job.company.is_active
    )


class MessageService:
    """The conversation between an applicant and everyone who works on the
    company's jobs. Nobody else can tell that it exists."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repository = MessageRepository(session)

    async def _open(self, user: User, application_id: uuid.UUID) -> tuple[Application, bool]:
        return await ApplicationService(self.session).get_application_for_viewer(
            user=user, application_id=application_id
        )

    async def list_messages(
        self, *, user: User, application_id: uuid.UUID, page: int, limit: int
    ) -> tuple[Sequence[ApplicationMessage], int, bool, bool, bool]:
        """The messages, how many there are, whether the reader is the applicant,
        whether they can write, and whether their side blocked the other."""
        application, is_applicant = await self._open(user, application_id)
        messages, total = await self.repository.list_page(
            application_id, offset=(page - 1) * limit, limit=limit
        )
        blocks = await self.repository.blocked_by(application)
        can_write = is_open(application) and not blocks
        return messages, total, is_applicant, can_write, is_applicant in blocks

    async def set_block(self, *, user: User, application_id: uuid.UUID, blocked: bool) -> None:
        """Nobody writes while one side blocks the other. The blocked side only sees
        that the conversation is closed."""
        application, is_applicant = await self._open(user, application_id)
        await self.repository.set_block(application, by_applicant=is_applicant, blocked=blocked)
        await self.session.commit()

    async def send(
        self, *, user: User, application_id: uuid.UUID, body: str
    ) -> tuple[ApplicationMessage, bool]:
        """Returns the message, and whether the other side should be told."""
        application, is_applicant = await self._open(user, application_id)
        if not is_open(application) or await self.repository.blocked_by(application):
            raise BadRequestException(detail="This conversation is closed")
        already_told = await self.repository.has_unread_since(
            application_id, from_applicant=is_applicant, since=datetime.now(UTC) - QUIET_TIME
        )
        message = ApplicationMessage(
            application_id=application_id,
            sender_id=user.id,
            from_applicant=is_applicant,
            body=body,
        )
        self.session.add(message)
        # Whoever answers has read what they answer to.
        await self.repository.mark_read(application_id, from_applicant=not is_applicant)
        await self.session.commit()
        saved = await self.repository.get(application_id, message.id)
        assert saved is not None
        return saved, not already_told

    async def mark_read(self, *, user: User, application_id: uuid.UUID) -> None:
        _, is_applicant = await self._open(user, application_id)
        await self.repository.mark_read(application_id, from_applicant=not is_applicant)
        await self.repository.mark_notifications_read(application_id, user_id=user.id)
        await self.session.commit()

    async def report(
        self,
        *,
        user: User,
        application_id: uuid.UUID,
        message_id: uuid.UUID,
        reason: MessageReportReason,
        details: str | None,
    ) -> None:
        _, is_applicant = await self._open(user, application_id)
        message = await self.repository.get(application_id, message_id)
        if message is None:
            raise NotFoundException(detail="Message not found")
        if message.from_applicant == is_applicant:
            raise BadRequestException(detail="You cannot report your own message")
        if message.removed_at:
            raise BadRequestException(detail="This message was already removed")
        self.session.add(
            MessageReport(
                message_id=message_id, reporter_id=user.id, reason=reason, details=details or None
            )
        )
        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise ConflictException(detail="This message was already reported") from exc

    # ── Administrators ──────────────────────────────────────────────────

    async def list_reports(
        self, *, status: ReportStatus | None, page: int, limit: int
    ) -> tuple[Sequence[MessageReport], int]:
        return await self.repository.list_reports(
            status=status, offset=(page - 1) * limit, limit=limit
        )

    async def review(
        self,
        *,
        admin: User,
        report_id: uuid.UUID,
        status: str,
        admin_notes: str | None,
        remove_message: bool,
        ip_address: str | None,
        user_agent: str | None,
    ) -> MessageReport:
        report = await self.repository.get_report(report_id)
        if report is None:
            raise NotFoundException(detail="Report not found")
        before = str(report.status)
        report.status = ReportStatus(status)
        report.admin_notes = admin_notes
        report.reviewed_at = datetime.now(UTC)
        if remove_message and report.message.removed_at is None:
            report.message.removed_at = report.reviewed_at
        await AuditService(self.session).log(
            admin_id=admin.id,
            action_type=AdminActionType.REPORT_REVIEW,
            resource_type=AdminResourceType.REPORT,
            resource_id=report.id,
            changes={"status": [before, status], "message_removed": remove_message},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        await self.session.commit()
        return report

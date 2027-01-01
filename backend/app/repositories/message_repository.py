import uuid
from collections.abc import Collection, Sequence
from datetime import UTC, datetime

from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.application import Application
from app.models.application_message import ApplicationMessage, MessageBlock, MessageReport
from app.models.job import Job
from app.models.job_report import ReportStatus
from app.models.notification import Notification, NotificationType


class MessageRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_page(
        self, application_id: uuid.UUID, *, offset: int, limit: int
    ) -> tuple[Sequence[ApplicationMessage], int]:
        """Newest first."""
        ours = ApplicationMessage.application_id == application_id
        total = await self.session.scalar(select(func.count(ApplicationMessage.id)).where(ours))
        result = await self.session.execute(
            select(ApplicationMessage)
            .where(ours)
            .options(
                selectinload(ApplicationMessage.sender), selectinload(ApplicationMessage.report)
            )
            .order_by(ApplicationMessage.created_at.desc(), ApplicationMessage.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total or 0

    async def get(
        self, application_id: uuid.UUID, message_id: uuid.UUID
    ) -> ApplicationMessage | None:
        return await self.session.scalar(
            select(ApplicationMessage)
            .where(
                ApplicationMessage.id == message_id,
                ApplicationMessage.application_id == application_id,
            )
            .options(
                selectinload(ApplicationMessage.sender), selectinload(ApplicationMessage.report)
            )
        )

    async def has_unread_since(
        self, application_id: uuid.UUID, *, from_applicant: bool, since: datetime
    ) -> bool:
        found = await self.session.scalar(
            select(ApplicationMessage.id)
            .where(
                ApplicationMessage.application_id == application_id,
                ApplicationMessage.from_applicant.is_(from_applicant),
                ApplicationMessage.read_at.is_(None),
                ApplicationMessage.created_at > since,
            )
            .limit(1)
        )
        return found is not None

    async def mark_read(self, application_id: uuid.UUID, *, from_applicant: bool) -> None:
        await self.session.execute(
            update(ApplicationMessage)
            .where(
                ApplicationMessage.application_id == application_id,
                ApplicationMessage.from_applicant.is_(from_applicant),
                ApplicationMessage.read_at.is_(None),
            )
            .values(read_at=datetime.now(UTC))
        )

    async def mark_notifications_read(
        self, application_id: uuid.UUID, *, user_id: uuid.UUID
    ) -> None:
        await self.session.execute(
            update(Notification)
            .where(
                Notification.user_id == user_id,
                Notification.type == NotificationType.new_message,
                Notification.read_at.is_(None),
                Notification.data["application_id"].as_string() == str(application_id),
            )
            .values(read_at=datetime.now(UTC))
            .execution_options(synchronize_session=False)
        )

    async def count_unread(
        self, application_ids: Collection[uuid.UUID], *, from_applicant: bool
    ) -> dict[uuid.UUID, int]:
        if not application_ids:
            return {}
        result = await self.session.execute(
            select(ApplicationMessage.application_id, func.count())
            .where(
                ApplicationMessage.application_id.in_(application_ids),
                ApplicationMessage.from_applicant.is_(from_applicant),
                ApplicationMessage.read_at.is_(None),
            )
            .group_by(ApplicationMessage.application_id)
        )
        return {row[0]: row[1] for row in result.all()}

    # ── Blocks ──────────────────────────────────────────────────────────

    async def blocked_by(self, application: Application) -> set[bool]:
        """`True` when the applicant blocked the company, `False` for the reverse."""
        result = await self.session.execute(
            select(MessageBlock.by_applicant).where(
                MessageBlock.company_id == application.job.company_id,
                MessageBlock.applicant_id == application.applicant_id,
            )
        )
        return set(result.scalars().all())

    async def set_block(
        self, application: Application, *, by_applicant: bool, blocked: bool
    ) -> None:
        values = {
            "company_id": application.job.company_id,
            "applicant_id": application.applicant_id,
            "by_applicant": by_applicant,
        }
        if blocked:
            await self.session.execute(
                insert(MessageBlock).values(**values).on_conflict_do_nothing()
            )
        else:
            await self.session.execute(delete(MessageBlock).filter_by(**values))

    # ── Reports ─────────────────────────────────────────────────────────

    async def list_reports(
        self, *, status: ReportStatus | None, offset: int, limit: int
    ) -> tuple[Sequence[MessageReport], int]:
        conditions = [MessageReport.status == status] if status else []
        total = await self.session.scalar(select(func.count(MessageReport.id)).where(*conditions))
        result = await self.session.execute(
            self._reports()
            .where(*conditions)
            .order_by(MessageReport.created_at.desc(), MessageReport.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total or 0

    async def get_report(self, report_id: uuid.UUID) -> MessageReport | None:
        return await self.session.scalar(self._reports().where(MessageReport.id == report_id))

    @staticmethod
    def _reports():
        message = selectinload(MessageReport.message)
        return select(MessageReport).options(
            selectinload(MessageReport.reporter),
            message.selectinload(ApplicationMessage.sender),
            message.selectinload(ApplicationMessage.application)
            .selectinload(Application.job)
            .selectinload(Job.company),
        )

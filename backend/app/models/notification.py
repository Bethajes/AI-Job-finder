import enum
import uuid
from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class NotificationType(str, enum.Enum):
    application_sent = "application_sent"
    application_status = "application_status"
    new_job = "new_job"
    new_application = "new_application"
    company_verification = "company_verification"
    job_moderated = "job_moderated"
    company_invitation = "company_invitation"
    new_message = "new_message"
    interview_reminder = "interview_reminder"
    interview_changed = "interview_changed"
    interview_confirmed = "interview_confirmed"
    saved_job_closing = "saved_job_closing"
    applicants_waiting = "applicants_waiting"
    own_job_closing = "own_job_closing"


class Notification(Base):
    """One entry in a user's notification list."""

    __tablename__ = "notifications"
    __table_args__ = (
        Index("ix_notifications_user_id_created_at", "user_id", "created_at"),
        Index("ix_notifications_unread", "user_id", postgresql_where=text("read_at IS NULL")),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[NotificationType] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    # Ids that the apps use to open the right screen, for example `job_id`.
    data: Mapped[dict[str, str]] = mapped_column(JSON, nullable=False, default=dict)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

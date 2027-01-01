import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String, Text, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.job_report import ReportStatus

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.user import User


class MessageReportReason(str, enum.Enum):
    scam = "scam"
    asks_for_money = "asks-for-money"
    harassment = "harassment"
    discrimination = "discrimination"
    other = "other"


class ApplicationMessage(Base):
    """What the applicant and the company write to each other."""

    __tablename__ = "application_messages"
    __table_args__ = (
        Index("ix_application_messages_application_id_created_at", "application_id", "created_at"),
        Index(
            "ix_application_messages_unread",
            "application_id",
            postgresql_where=text("read_at IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("applications.id", ondelete="CASCADE"), nullable=False
    )
    # Empty when a person of the company deleted their account. The message stays
    # because the company wrote it. An applicant's messages go with the application.
    sender_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    from_applicant: Mapped[bool] = mapped_column(Boolean, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    # When somebody on the other side first saw it.
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # An administrator took the text away. Only administrators still see it.
    removed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp(), nullable=False
    )

    application: Mapped["Application"] = relationship("Application")
    sender: Mapped["User | None"] = relationship("User")
    report: Mapped["MessageReport | None"] = relationship(
        "MessageReport", back_populates="message", passive_deletes=True
    )


class MessageReport(Base):
    """One side telling the administrators about a message of the other side."""

    __tablename__ = "message_reports"
    __table_args__ = (Index("ix_message_reports_status_created_at", "status", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    message_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("application_messages.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    reporter_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    reason: Mapped[MessageReportReason] = mapped_column(String(30), nullable=False)
    details: Mapped[str | None] = mapped_column(Text)
    status: Mapped[ReportStatus] = mapped_column(
        String(20), nullable=False, default=ReportStatus.open
    )
    admin_notes: Mapped[str | None] = mapped_column(Text)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    message: Mapped[ApplicationMessage] = relationship(ApplicationMessage, back_populates="report")
    reporter: Mapped["User | None"] = relationship("User")


class MessageBlock(Base):
    """One side that wants no more messages from the other, for every application
    of that person to that company."""

    __tablename__ = "message_blocks"

    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), primary_key=True
    )
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    # Each side has its own, and can only take back its own.
    by_applicant: Mapped[bool] = mapped_column(Boolean, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

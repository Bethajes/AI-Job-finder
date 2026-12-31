import uuid
from datetime import datetime
from pathlib import PurePosixPath
from typing import TYPE_CHECKING, ClassVar

from sqlalchemy import (
    JSON,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.enums import ApplicationSource, ApplicationStatus

if TYPE_CHECKING:
    from app.models.job import Job
    from app.models.resume import Resume
    from app.models.user import User


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (
        # Hot query paths: employer pipelines filter by (job, status);
        # seekers filter their own list by status.
        Index("ix_applications_job_id_status", "job_id", "status"),
        Index("ix_applications_applicant_id_status", "applicant_id", "status"),
        Index("ix_applications_applied_at", "applied_at"),
        # One running application per person and job, also when two requests race.
        Index(
            "uq_applications_one_active",
            "job_id",
            "applicant_id",
            unique=True,
            postgresql_where=text("status NOT IN ('rejected', 'withdrawn')"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )

    # Relationships
    job_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("jobs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    applicant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    # Application lifecycle
    status: Mapped[ApplicationStatus] = mapped_column(
        String(20),
        nullable=False,
        default=ApplicationStatus.APPLIED,
        index=True,
    )
    cover_letter: Mapped[str | None] = mapped_column(Text, nullable=True)

    # A copy of each question with its answer: [{"question": str, "answer": str}].
    # The employer can change the questions of the job later.
    answers: Mapped[list[dict[str, str]]] = mapped_column(
        JSON, nullable=False, default=list, server_default="[]"
    )

    # Documents: resume is required; extras (portfolios, certificates) are a
    # JSON array of {"name": str, "url": str} objects.
    resume_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="SET NULL"), index=True
    )
    # Applications sent before the `resumes` table existed only have an address.
    resume_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    additional_documents: Mapped[list | None] = mapped_column(
        JSON, nullable=True, default=list
    )

    # Employer-only notes (never exposed to the applicant)
    employer_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Metadata / analytics
    source: Mapped[ApplicationSource] = mapped_column(
        String(20), nullable=False, default=ApplicationSource.WEB
    )
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)

    # Timestamps
    applied_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    viewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    interview_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # An address, a phone number or a link. The two sides see it, and nobody else.
    interview_place: Mapped[str | None] = mapped_column(String(300))
    # When the employer last set the time or the place, and the applicant was told.
    interview_set_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # When the applicant said that they will come. Empty again after a change.
    interview_confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    interview_reminded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Counters denormalized for quick analytics (e.g. re-application rules)
    status_change_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    job: Mapped["Job"] = relationship("Job", back_populates="applications")
    applicant: Mapped["User"] = relationship("User")
    resume: Mapped["Resume | None"] = relationship("Resume")

    status_changes: Mapped[list["ApplicationStatusChange"]] = relationship(
        order_by="ApplicationStatusChange.changed_at", passive_deletes=True
    )

    # Not stored: the service counts it for the side that is looking.
    unread_messages: ClassVar[int] = 0
    # The applicant's skills that the job mentions. Set when an employer looks.
    matching_skills: ClassVar[list[str]] = []

    @property
    def resume_file_name(self) -> str | None:
        if self.resume is not None:
            return self.resume.file_name
        return f"CV{PurePosixPath(self.resume_url).suffix}" if self.resume_url else None

    def __repr__(self) -> str:
        return f"<Application {self.id} job={self.job_id} applicant={self.applicant_id} ({self.status})>"


class ApplicationStatusChange(Base):
    """What happened to an application and when, for the applicant's timeline."""

    __tablename__ = "application_status_changes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("applications.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    status: Mapped[ApplicationStatus] = mapped_column(String(20), nullable=False)
    changed_at: Mapped[datetime] = mapped_column(
        # Not now(): that is the start of the transaction, the same for every row in it.
        DateTime(timezone=True), server_default=func.clock_timestamp(), nullable=False
    )

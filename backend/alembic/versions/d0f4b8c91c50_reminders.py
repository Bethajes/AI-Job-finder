"""When a person was reminded of an interview or a saved job.

Revision ID: d0f4b8c91c50
Revises: c9e3a7b80b39
Create Date: 2026-12-31 22:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d0f4b8c91c50"
down_revision: Union[str, None] = "c9e3a7b80b39"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "applications",
        sa.Column("interview_reminded_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "saved_jobs", sa.Column("reminded_at", sa.DateTime(timezone=True), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("saved_jobs", "reminded_at")
    op.drop_column("applications", "interview_reminded_at")

"""Emails that are waiting to be sent again.

Revision ID: b8d2f6a97a28
Revises: a7c1e5f86917
Create Date: 2026-12-31 20:30:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b8d2f6a97a28"
down_revision: Union[str, None] = "a7c1e5f86917"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "unsent_emails",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("recipient", sa.String(length=255), nullable=False),
        sa.Column("subject", sa.Text(), nullable=False),
        sa.Column("html", sa.Text(), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("next_attempt_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_unsent_emails_recipient", "unsent_emails", ["recipient"])
    op.create_index("ix_unsent_emails_next_attempt_at", "unsent_emails", ["next_attempt_at"])


def downgrade() -> None:
    op.drop_table("unsent_emails")

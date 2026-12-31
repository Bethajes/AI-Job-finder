"""The language of a user, for emails and notifications.

Revision ID: a7c1e5f86917
Revises: f6b0d4e75806
Create Date: 2026-12-31 20:10:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a7c1e5f86917"
down_revision: Union[str, None] = "f6b0d4e75806"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users", sa.Column("language", sa.String(length=2), server_default="en", nullable=False)
    )


def downgrade() -> None:
    op.drop_column("users", "language")

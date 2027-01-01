"""CVs that were made from the profile.

Revision ID: e1a5c9d02d61
Revises: d0f4b8c91c50
Create Date: 2026-12-31 23:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e1a5c9d02d61"
down_revision: Union[str, None] = "d0f4b8c91c50"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "resumes",
        sa.Column("made_from_profile", sa.Boolean(), server_default=sa.false(), nullable=False),
    )
    op.create_index(
        "uq_resumes_one_made_from_profile",
        "resumes",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("made_from_profile AND removed_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_index("uq_resumes_one_made_from_profile", table_name="resumes")
    op.drop_column("resumes", "made_from_profile")

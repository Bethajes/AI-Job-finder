"""Job seekers who want to hear about the new jobs of a company.

Revision ID: a3c7e1f24f83
Revises: f2b6d0e13e72
Create Date: 2027-01-01 00:10:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "a3c7e1f24f83"
down_revision: Union[str, None] = "f2b6d0e13e72"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "company_follows",
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "company_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("companies.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("ix_company_follows_company_id", "company_follows", ["company_id"])


def downgrade() -> None:
    op.drop_index("ix_company_follows_company_id", table_name="company_follows")
    op.drop_table("company_follows")

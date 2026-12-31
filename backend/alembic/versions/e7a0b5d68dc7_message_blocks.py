"""One side of a conversation that wants no more messages from the other.

Revision ID: e7a0b5d68dc7
Revises: d6fab4c57cb6
Create Date: 2027-01-01 03:00:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "e7a0b5d68dc7"
down_revision: Union[str, None] = "d6fab4c57cb6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "message_blocks",
        sa.Column(
            "company_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("companies.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "applicant_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("by_applicant", sa.Boolean(), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("ix_message_blocks_applicant_id", "message_blocks", ["applicant_id"])


def downgrade() -> None:
    op.drop_index("ix_message_blocks_applicant_id", table_name="message_blocks")
    op.drop_table("message_blocks")

"""Where an interview takes place, and whether the applicant will come.

Revision ID: b4d8f2a35a94
Revises: a3c7e1f24f83
Create Date: 2027-01-01 00:20:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b4d8f2a35a94"
down_revision: Union[str, None] = "a3c7e1f24f83"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("applications", sa.Column("interview_place", sa.String(300)))
    op.add_column("applications", sa.Column("interview_set_at", sa.DateTime(timezone=True)))
    op.add_column("applications", sa.Column("interview_confirmed_at", sa.DateTime(timezone=True)))


def downgrade() -> None:
    op.drop_column("applications", "interview_confirmed_at")
    op.drop_column("applications", "interview_set_at")
    op.drop_column("applications", "interview_place")

"""Questions of an employer, and the answers of the applicants.

Revision ID: c5e9a3b46ba5
Revises: b4d8f2a35a94
Create Date: 2027-01-01 00:30:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c5e9a3b46ba5"
down_revision: Union[str, None] = "b4d8f2a35a94"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    for table, column in (("jobs", "questions"), ("applications", "answers")):
        op.add_column(table, sa.Column(column, sa.JSON(), nullable=False, server_default="[]"))


def downgrade() -> None:
    op.drop_column("applications", "answers")
    op.drop_column("jobs", "questions")

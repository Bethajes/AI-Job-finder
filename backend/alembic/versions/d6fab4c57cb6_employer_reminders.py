"""When employers were reminded.

Revision ID: d6fab4c57cb6
Revises: c5e9a3b46ba5
Create Date: 2027-01-01 00:40:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d6fab4c57cb6"
down_revision: Union[str, None] = "c5e9a3b46ba5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMNS = (("jobs", "reminded_deadline"), ("companies", "applicants_reminded_at"))


def upgrade() -> None:
    for table, column in COLUMNS:
        op.add_column(table, sa.Column(column, sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    for table, column in COLUMNS:
        op.drop_column(table, column)

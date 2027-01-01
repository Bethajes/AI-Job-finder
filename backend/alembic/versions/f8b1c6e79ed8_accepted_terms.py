"""Which version of the terms a person accepted, and when.

Revision ID: f8b1c6e79ed8
Revises: e7a0b5d68dc7
Create Date: 2027-01-01 07:30:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f8b1c6e79ed8"
down_revision: Union[str, None] = "e7a0b5d68dc7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("terms_version", sa.String(30)))
    op.add_column("users", sa.Column("terms_accepted_at", sa.DateTime(timezone=True)))


def downgrade() -> None:
    op.drop_column("users", "terms_accepted_at")
    op.drop_column("users", "terms_version")

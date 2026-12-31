"""Company teams: members and invitations; jobs outlive the account that wrote them.

Revision ID: f6b0d4e75806
Revises: e5a9c3d64705
Create Date: 2026-12-31 16:40:00

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f6b0d4e75806"
down_revision: Union[str, None] = "e5a9c3d64705"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

POSTED_BY = "jobs_posted_by_id_fkey"


def _timestamp(name: str, **options) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), nullable=False, **options)


def upgrade() -> None:
    op.create_table(
        "company_members",
        sa.Column("company_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        _timestamp("created_at", server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("company_id", "user_id"),
    )
    op.create_index("ix_company_members_user_id", "company_members", ["user_id"])
    op.create_table(
        "company_invitations",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("company_id", sa.UUID(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        _timestamp("expires_at"),
        _timestamp("created_at", server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(["company_id"], ["companies.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("company_id", "email", name="uq_company_invitations_company_email"),
    )
    op.create_index("ix_company_invitations_email", "company_invitations", ["email"])
    # A colleague who deletes their account must not take the company's jobs along.
    op.alter_column("jobs", "posted_by_id", nullable=True)
    op.drop_constraint(POSTED_BY, "jobs", type_="foreignkey")
    op.create_foreign_key(POSTED_BY, "jobs", "users", ["posted_by_id"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.execute(
        "UPDATE jobs SET posted_by_id = companies.owner_id FROM companies "
        "WHERE companies.id = jobs.company_id AND jobs.posted_by_id IS NULL"
    )
    op.drop_constraint(POSTED_BY, "jobs", type_="foreignkey")
    op.create_foreign_key(POSTED_BY, "jobs", "users", ["posted_by_id"], ["id"], ondelete="CASCADE")
    op.alter_column("jobs", "posted_by_id", nullable=False)
    op.drop_table("company_invitations")
    op.drop_table("company_members")

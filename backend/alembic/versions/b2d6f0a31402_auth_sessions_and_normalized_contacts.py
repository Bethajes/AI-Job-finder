"""Auth sessions; lower-case emails; E.164 phone numbers.

Revision ID: b2d6f0a31402
Revises: a1c5e9d20301
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from app.utils.phone import normalize_phone

revision: str = "b2d6f0a31402"
down_revision: Union[str, None] = "a1c5e9d20301"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "auth_sessions",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("user_id", sa.UUID(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("refresh_jti", sa.UUID(), nullable=False),
        sa.Column("previous_jti", sa.UUID(), nullable=True),
        sa.Column("rotated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("user_agent", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_auth_sessions_user_id", "auth_sessions", ["user_id"])
    op.create_index("ix_auth_sessions_expires_at", "auth_sessions", ["expires_at"])

    connection = op.get_bind()
    duplicates = connection.execute(
        sa.text("SELECT count(*) FROM (SELECT 1 FROM users GROUP BY lower(email) HAVING count(*) > 1) d")
    ).scalar_one()
    if duplicates:
        raise RuntimeError(
            f"{duplicates} email address(es) are used by several accounts that differ only in "
            "letter case. Merge or rename those accounts, then run the migration again."
        )
    op.execute("UPDATE users SET email = lower(email) WHERE email <> lower(email)")
    op.create_check_constraint("ck_users_email_lowercase", "users", "email = lower(email)")

    # Normalize the phone numbers that can be; leave unrecognisable or
    # conflicting values untouched rather than lose them.
    rows = connection.execute(sa.text("SELECT id, phone FROM users WHERE phone IS NOT NULL")).all()
    taken = {phone for _, phone in rows}
    for user_id, phone in rows:
        try:
            normalized = normalize_phone(phone)
        except ValueError:
            continue
        if normalized == phone or normalized in taken:
            continue
        connection.execute(
            sa.text("UPDATE users SET phone = :phone WHERE id = :id"),
            {"phone": normalized, "id": user_id},
        )
        taken.add(normalized)


def downgrade() -> None:
    op.drop_constraint("ck_users_email_lowercase", "users", type_="check")
    op.drop_table("auth_sessions")

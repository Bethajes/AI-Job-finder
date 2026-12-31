"""Drop the duplicate unique constraint on device_tokens.token_hash.

The column already has the unique index ix_device_tokens_token_hash, which is
what the model declares; the extra constraint only doubled write cost.

Revision ID: a1c5e9d20301
Revises: b8e4c2a7d1f9
"""

from typing import Sequence, Union

from alembic import op

revision: str = "a1c5e9d20301"
down_revision: Union[str, None] = "b8e4c2a7d1f9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint("uq_device_tokens_token_hash", "device_tokens", type_="unique")


def downgrade() -> None:
    op.create_unique_constraint(
        "uq_device_tokens_token_hash", "device_tokens", ["token_hash"]
    )

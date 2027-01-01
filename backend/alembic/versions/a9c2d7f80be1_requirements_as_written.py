"""Requirements of jobs in the letters that people typed.

Other letters than the English ones were stored as codes, so searches and
recommended jobs did not find requirements in Amharic. `search_vector` follows
by itself.

Revision ID: a9c2d7f80be1
Revises: f8b1c6e79ed8
Create Date: 2027-01-01 08:00:00

"""
from typing import Sequence, Union

from alembic import op

revision: str = "a9c2d7f80be1"
down_revision: Union[str, None] = "f8b1c6e79ed8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # jsonb can't hold the character with the number zero. Such a job stays as it is.
    op.execute(
        r"""
        UPDATE jobs SET requirements = requirements::jsonb::text::json
        WHERE strpos(requirements::text, '\u') > 0
          AND strpos(requirements::text, '\u0000') = 0
        """
    )


def downgrade() -> None:
    """Both ways of writing mean the same, so there is nothing to take back."""

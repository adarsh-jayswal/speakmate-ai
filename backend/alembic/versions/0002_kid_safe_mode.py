"""Add persistent kid_safe_mode column to learner_profiles

Revision ID: 0002_kid_safe_mode
Revises: 0001_initial_schema
Create Date: 2026-12-12

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_kid_safe_mode"
down_revision: Union[str, Sequence[str], None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("learner_profiles", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                "kid_safe_mode",
                sa.Boolean(),
                nullable=False,
                server_default=sa.false(),
            )
        )

    # Enable kid_safe_mode for existing child profiles without losing any rows
    op.execute(
        """
        UPDATE learner_profiles
        SET kid_safe_mode = 1
        WHERE category IN ('Nursery / LKG / UKG', 'Class 1–5', 'Class 1-5')
           OR (age IS NOT NULL AND age <= 12)
        """
    )


def downgrade() -> None:
    with op.batch_alter_table("learner_profiles", schema=None) as batch_op:
        batch_op.drop_column("kid_safe_mode")

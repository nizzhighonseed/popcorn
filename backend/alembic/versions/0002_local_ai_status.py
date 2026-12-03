"""Track queued local AI analysis status.

Revision ID: 0002_local_ai_status
Revises: 0001_initial
Create Date: 2026-12-03
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import context, op
import sqlalchemy as sa

revision: str = "0002_local_ai_status"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    if context.is_offline_mode():
        # The initial migration is metadata-driven and already includes these
        # columns; online inspection below only patches pre-existing databases.
        return
    bind = op.get_bind()
    columns = {column["name"] for column in sa.inspect(bind).get_columns("code_analyses")}
    if "ai_status" not in columns:
        op.add_column(
            "code_analyses",
            sa.Column("ai_status", sa.String(length=20), nullable=False, server_default="unavailable"),
        )
    if "ai_truncated" not in columns:
        op.add_column(
            "code_analyses",
            sa.Column("ai_truncated", sa.Boolean(), nullable=False, server_default=sa.false()),
        )


def downgrade() -> None:
    bind = op.get_bind()
    columns = {column["name"] for column in sa.inspect(bind).get_columns("code_analyses")}
    if "ai_truncated" in columns:
        op.drop_column("code_analyses", "ai_truncated")
    if "ai_status" in columns:
        op.drop_column("code_analyses", "ai_status")

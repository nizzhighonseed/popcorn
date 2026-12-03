"""Add job ownership and submission job linkage

Revision ID: 6f0ee1c1d209
Revises: 0002_local_ai_status
Create Date: 2026-12-03 22:56:13.726357
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '6f0ee1c1d209'
down_revision: Union[str, None] = '0002_local_ai_status'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("jobs", sa.Column("user_id", sa.String(length=36), nullable=True))
    op.add_column("jobs", sa.Column("running_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("submissions", sa.Column("job_id", sa.String(length=36), nullable=True))
    op.execute("DELETE FROM jobs WHERE user_id IS NULL")
    op.alter_column("jobs", "user_id", nullable=False)
    op.create_foreign_key("fk_jobs_user_id_users", "jobs", "users", ["user_id"], ["id"], ondelete="CASCADE")
    op.create_foreign_key("fk_submissions_job_id_jobs", "submissions", "jobs", ["job_id"], ["id"], ondelete="CASCADE")
    op.create_index("ix_jobs_user_id_status", "jobs", ["user_id", "status"])


def downgrade() -> None:
    op.drop_index("ix_jobs_user_id_status", table_name="jobs")
    op.drop_constraint("fk_submissions_job_id_jobs", "submissions", type_="foreignkey")
    op.drop_constraint("fk_jobs_user_id_users", "jobs", type_="foreignkey")
    op.drop_column("submissions", "job_id")
    op.drop_column("jobs", "running_at")
    op.drop_column("jobs", "user_id")

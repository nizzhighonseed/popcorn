"""Add job ownership and submission job linkage

Revision ID: 6f0ee1c1d209
Revises: 0002_local_ai_status
Create Date: 2026-12-03 22:56:13.726357

Idempotent against schemas produced by ``0001_initial`` (which builds tables
from current SQLAlchemy metadata and may already contain ``jobs.user_id``,
``jobs.running_at``, ``submissions.job_id`` and their foreign keys). Online we
inspect the live schema and only add what is missing; offline (``--sql``) we
emit PostgreSQL conditional ``IF NOT EXISTS`` / guarded ``DO`` blocks. Works on
a fresh database and when upgrading from ``0002_local_ai_status``.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import context, op
import sqlalchemy as sa


revision: str = '6f0ee1c1d209'
down_revision: Union[str, None] = '0002_local_ai_status'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _has_column(bind: sa.engine.Connection, table: str, column: str) -> bool:
    try:
        return any(col["name"] == column for col in sa.inspect(bind).get_columns(table))
    except Exception:
        return False


def _has_constraint(
    bind: sa.engine.Connection, table: str, name: str, column: str | None = None
) -> bool:
    try:
        fks = sa.inspect(bind).get_foreign_keys(table)
    except Exception:
        fks = []
    if any(fk.get("name") == name for fk in fks):
        return True
    if column is not None and any(
        column in (fk.get("constrained_columns") or []) for fk in fks
    ):
        return True
    try:
        if any(ck.get("name") == name for ck in sa.inspect(bind).get_check_constraints(table)):
            return True
    except Exception:
        pass
    return False


def _has_named_constraint(bind: sa.engine.Connection, table: str, name: str) -> bool:
    try:
        return any(fk.get("name") == name for fk in sa.inspect(bind).get_foreign_keys(table))
    except Exception:
        return False


def _has_index(bind: sa.engine.Connection, table: str, name: str) -> bool:
    try:
        return any(idx.get("name") == name for idx in sa.inspect(bind).get_indexes(table))
    except Exception:
        return False


def _upgrade_offline() -> None:
    """Emit PostgreSQL-safe conditional SQL without inspecting a live DB."""
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'jobs' AND column_name = 'user_id'
            ) THEN
                ALTER TABLE jobs ADD COLUMN user_id VARCHAR(36);
            END IF;
        END
        $$
        """
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'jobs' AND column_name = 'running_at'
            ) THEN
                ALTER TABLE jobs ADD COLUMN running_at TIMESTAMP WITH TIME ZONE;
            END IF;
        END
        $$
        """
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'submissions' AND column_name = 'job_id'
            ) THEN
                ALTER TABLE submissions ADD COLUMN job_id VARCHAR(36);
            END IF;
        END
        $$
        """
    )
    op.execute("DELETE FROM jobs WHERE user_id IS NULL")
    op.execute("ALTER TABLE jobs ALTER COLUMN user_id SET NOT NULL")
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_jobs_user_id_users') THEN
                ALTER TABLE jobs
                ADD CONSTRAINT fk_jobs_user_id_users
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;
            END IF;
        END
        $$
        """
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_submissions_job_id_jobs') THEN
                ALTER TABLE submissions
                ADD CONSTRAINT fk_submissions_job_id_jobs
                FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE;
            END IF;
        END
        $$
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_jobs_user_id_status ON jobs (user_id, status)")


def upgrade() -> None:
    if context.is_offline_mode():
        _upgrade_offline()
        return

    bind = op.get_bind()

    if not _has_column(bind, "jobs", "user_id"):
        op.add_column("jobs", sa.Column("user_id", sa.String(length=36), nullable=True))
    if not _has_column(bind, "jobs", "running_at"):
        op.add_column("jobs", sa.Column("running_at", sa.DateTime(timezone=True), nullable=True))
    if not _has_column(bind, "submissions", "job_id"):
        op.add_column("submissions", sa.Column("job_id", sa.String(length=36), nullable=True))

    # Backfill orphaned/unowned jobs before enforcing NOT NULL + FK.
    op.execute("DELETE FROM jobs WHERE user_id IS NULL")
    op.alter_column("jobs", "user_id", existing_type=sa.String(length=36), nullable=False)

    if not _has_constraint(bind, "jobs", "fk_jobs_user_id_users", "user_id"):
        op.create_foreign_key(
            "fk_jobs_user_id_users", "jobs", "users", ["user_id"], ["id"], ondelete="CASCADE"
        )
    if not _has_constraint(bind, "submissions", "fk_submissions_job_id_jobs", "job_id"):
        op.create_foreign_key(
            "fk_submissions_job_id_jobs", "submissions", "jobs", ["job_id"], ["id"], ondelete="CASCADE"
        )

    if not _has_index(bind, "jobs", "ix_jobs_user_id_status"):
        op.create_index("ix_jobs_user_id_status", "jobs", ["user_id", "status"])


def downgrade() -> None:
    bind = op.get_bind()
    offline = context.is_offline_mode()

    if offline or _has_index(bind, "jobs", "ix_jobs_user_id_status"):
        op.drop_index("ix_jobs_user_id_status", table_name="jobs")
    if offline or _has_named_constraint(bind, "submissions", "fk_submissions_job_id_jobs"):
        op.drop_constraint("fk_submissions_job_id_jobs", "submissions", type_="foreignkey")
    if offline or _has_named_constraint(bind, "jobs", "fk_jobs_user_id_users"):
        op.drop_constraint("fk_jobs_user_id_users", "jobs", type_="foreignkey")
    if offline or _has_column(bind, "submissions", "job_id"):
        op.drop_column("submissions", "job_id")
    if offline or _has_column(bind, "jobs", "running_at"):
        op.drop_column("jobs", "running_at")
    if offline or _has_column(bind, "jobs", "user_id"):
        op.alter_column("jobs", "user_id", nullable=True)
        op.drop_column("jobs", "user_id")

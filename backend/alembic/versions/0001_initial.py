"""Initial schema.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-03

The schema is defined by the SQLAlchemy models in ``app.models``. Building the
initial migration from that metadata keeps this file in sync with the models
while the project is still young. Later migrations should use normal Alembic
operations.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op

from app.db import Base
import app.models  # noqa: F401 - registers metadata

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    Base.metadata.drop_all(bind=op.get_bind())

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
    pass


def downgrade() -> None:
    pass

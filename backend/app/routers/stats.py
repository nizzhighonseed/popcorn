from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import AdminUser, CurrentUser
from app.schemas import AdminStats, MistakePatternPublic, StudentStats
from app.services.mistakes import get_weak_topics
from app.services.stats import get_admin_stats, get_student_stats

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("/student", response_model=StudentStats)
def student_stats(
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    return get_student_stats(db, user.id)


@router.get("/weak-topics", response_model=list[MistakePatternPublic])
def weak_topics(
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    take: int = Query(default=6, ge=1, le=20),
) -> list:
    return get_weak_topics(db, user.id, take)


@router.get("/admin", response_model=AdminStats)
def admin_stats(
    user: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    return get_admin_stats(db)

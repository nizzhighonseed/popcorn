from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.db import get_db
from app.errors import not_found
from app.models import Difficulty, Problem, Resource, Topic, TopicCategory
from app.schemas import (
    ProblemSummary,
    ResourcePublic,
    TestCasePublic,
    TopicPublic,
)

router = APIRouter(tags=["catalog"])


@router.get("/topics", response_model=list[TopicPublic])
def list_topics(
    db: Annotated[Session, Depends(get_db)],
    category: TopicCategory | None = None,
) -> list[Topic]:
    stmt = select(Topic).order_by(Topic.name.asc())
    if category:
        stmt = stmt.where(Topic.category == category)
    return list(db.scalars(stmt))


@router.get("/problems", response_model=list[ProblemSummary])
def list_problems(
    db: Annotated[Session, Depends(get_db)],
    topic: str | None = Query(default=None, max_length=80),
    difficulty: Difficulty | None = None,
    search: str | None = Query(default=None, max_length=200),
    take: int = Query(default=50, ge=1, le=100),
) -> list[Problem]:
    stmt = (
        select(Problem)
        .where(Problem.is_published.is_(True))
        .options(joinedload(Problem.topic))
        .order_by(Problem.created_at.desc())
        .limit(take)
    )
    if topic:
        stmt = stmt.join(Problem.topic).where(Topic.slug == topic)
    if difficulty:
        stmt = stmt.where(Problem.difficulty == difficulty)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(Problem.title.ilike(pattern), Problem.statement.ilike(pattern))
        )
    return list(db.scalars(stmt).unique())


@router.get("/problems/{slug}", response_model=ProblemSummary)
def get_problem(
    slug: str,
    db: Annotated[Session, Depends(get_db)],
) -> ProblemSummary:
    problem = db.scalar(
        select(Problem)
        .where(Problem.slug == slug)
        .options(
            joinedload(Problem.topic),
            selectinload(Problem.test_cases),
        )
    )
    if not problem or not problem.is_published:
        raise not_found("Problem not found")
    summary = ProblemSummary.model_validate(problem)
    # Never expose hidden test case inputs or expected outputs.
    summary.test_cases = [
        TestCasePublic.model_validate(test)
        for test in problem.test_cases
        if test.is_sample
    ]
    return summary


@router.get("/resources", response_model=list[ResourcePublic])
def list_resources(
    db: Annotated[Session, Depends(get_db)],
    topic: str | None = Query(default=None, max_length=80),
    take: int = Query(default=100, ge=1, le=200),
) -> list[Resource]:
    stmt = (
        select(Resource)
        .options(joinedload(Resource.topic))
        .order_by(Resource.created_at.asc())
        .limit(take)
    )
    if topic:
        stmt = stmt.join(Resource.topic).where(Topic.slug == topic)
    return list(db.scalars(stmt).unique())

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.db import get_db
from app.deps import CurrentUser
from app.errors import forbidden, not_found
from app.models import Language, Problem, Role, Submission, JobStatus
from app.schemas import AnalysisModel, SubmissionListItem, SubmissionPublic, OkResponse

router = APIRouter(prefix="/submissions", tags=["submissions"])


@router.get("", response_model=list[SubmissionListItem])
def list_submissions(
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    problem: str | None = Query(default=None, max_length=120),
    status: JobStatus | None = None,
    language: Language | None = None,
    take: int = Query(default=50, ge=1, le=100),
) -> list[Submission]:
    stmt = (
        select(Submission)
        .where(Submission.user_id == user.id)
        .options(joinedload(Submission.problem))
        .order_by(Submission.created_at.desc())
        .limit(take)
    )
    if problem:
        stmt = stmt.join(Submission.problem).where(Problem.slug == problem)
    if status:
        stmt = stmt.where(Submission.status == status)
    if language:
        stmt = stmt.where(Submission.language == language)
    return list(db.scalars(stmt).unique())


@router.get("/{submission_id}", response_model=SubmissionPublic)
def get_submission(
    submission_id: str,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> SubmissionPublic:
    submission = db.scalar(
        select(Submission)
        .where(Submission.id == submission_id)
        .options(
            joinedload(Submission.problem),
            selectinload(Submission.test_results),
            joinedload(Submission.analysis),
        )
    )
    if not submission:
        raise not_found("Submission not found")
    if submission.user_id != user.id and user.role != Role.ADMIN:
        raise forbidden("You do not have access to that submission")

    result = SubmissionPublic.model_validate(submission)
    if submission.analysis:
        result.analysis = AnalysisModel.model_validate(submission.analysis)
    return result


@router.delete("/{submission_id}/analysis", response_model=OkResponse)
def delete_saved_analysis(
    submission_id: str,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> OkResponse:
    submission = db.scalar(
        select(Submission)
        .where(Submission.id == submission_id)
        .options(joinedload(Submission.analysis))
    )
    if not submission:
        raise not_found("Submission not found")
    if submission.user_id != user.id and user.role != Role.ADMIN:
        raise forbidden("You do not have access to that submission")
    if submission.analysis:
        db.delete(submission.analysis)
        db.commit()
    return OkResponse()

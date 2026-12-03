from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.ai.queue import enqueue_explanation, read_explanation
from app.ai.service import explain_feedback
from app.config import settings
from app.db import get_db
from app.deps import CurrentUser
from app.errors import not_found
from app.models import Submission
from app.rate_limit import enforce_rate_limit
from app.schemas import AnalysisModel, AnalysisStatus, ExplainInput, ExplainResponse

router = APIRouter(prefix="/analyze", tags=["analysis"])


@router.get("/status/{submission_id}", response_model=AnalysisStatus)
def analysis_status(
    submission_id: str,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> AnalysisStatus:
    submission = db.scalar(
        select(Submission)
        .where(Submission.id == submission_id, Submission.user_id == user.id)
        .options(joinedload(Submission.analysis))
    )
    if not submission or not submission.analysis:
        raise not_found("Analysis not found")
    return AnalysisStatus(analysis=AnalysisModel.model_validate(submission.analysis))


@router.post("/explain", response_model=ExplainResponse)
def explain(
    payload: ExplainInput,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    enforce_rate_limit(
        "ai", user.id, settings.rate_limit_ai,
        "Please wait before asking for another explanation.",
    )
    submission = db.scalar(
        select(Submission)
        .where(Submission.id == payload.submission_id, Submission.user_id == user.id)
        .options(joinedload(Submission.analysis))
    )
    if not submission:
        raise not_found("Submission not found")
    stored = submission.analysis
    if not stored:
        raise not_found("This submission has no analysis to explain")

    analysis = {
        "summary": stored.summary,
        "issues": stored.issues if isinstance(stored.issues, list) else [],
    }
    fallback = explain_feedback(analysis, payload.issue_id)
    issue = next(
        (item for item in analysis["issues"] if item.get("id") == payload.issue_id),
        analysis["issues"][0] if analysis["issues"] else {},
    )
    job_id = enqueue_explanation(
        user.id,
        {
            "language": submission.language.value,
            "verdict": submission.status.value,
            "issue_title": str(issue.get("title", "General feedback")),
            "explanation": str(issue.get("explanation", stored.summary)),
            "how_to_fix": str(issue.get("how_to_fix", "Try the suggestion one step at a time.")),
            "example": str(issue.get("example", "")),
        },
    )
    return {
        **fallback,
        "job_id": job_id,
        "ai_status": "pending" if job_id else "unavailable",
    }


@router.get("/explain/{job_id}", response_model=ExplainResponse)
def explanation_status(job_id: str, user: CurrentUser) -> dict:
    result = read_explanation(user.id, job_id)
    if result is None:
        raise not_found("Detailed explanation not found")
    return {
        "job_id": job_id,
        "ai_status": result.get("status", "pending"),
        "source": result.get("source", "HEURISTIC"),
        "explanation": result.get("explanation", "The detailed local explanation is not available right now."),
    }


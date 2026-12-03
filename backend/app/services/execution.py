from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.config import settings
from app.ai.heuristic import AnalyzeInput
from app.ai.queue import enqueue_analysis
from app.ai.service import analyze_code
from app.errors import ApiError
from app.judge import JudgeTest, judge, run_single
from app.models import (
    AnalysisSource,
    CodeAnalysis,
    Language,
    Problem,
    Submission,
    SubmissionKind,
    TestResult,
    JobStatus,
    JobRecord,
)
from app.services.mistakes import record_mistakes
from app.services.recommendations import refresh_recommendations
from app.services.runner import RunRequest, get_execution_provider

MAX_SOURCE_LENGTH = 200_000
MAX_INPUT_LENGTH = 20_000
MAX_TESTS = 50


def execute_code(
    db: Session,
    *,
    user_id: str,
    kind: str,
    language: str,
    source_code: str,
    problem_slug: str | None = None,
    custom_input: str | None = None,
) -> dict:
    """Validate execution request and return job creation info.
    
    API request handlers must not invoke Docker directly.
    The actual job creation and enqueueing is handled by the jobs API routes.
    """
    source_code = (source_code or "").replace("\u0000", "")
    if not source_code.strip():
        raise ApiError("Write some code before running it", 400)
    if len(source_code) > MAX_SOURCE_LENGTH:
        raise ApiError(
            f"Code is too long (max {MAX_SOURCE_LENGTH:,} characters)", 413
        )
    if len(custom_input or "") > MAX_INPUT_LENGTH:
        raise ApiError("Custom input is too long", 413)

    try:
        language_enum = Language(language)
    except ValueError as error:
        raise ApiError("Unsupported language", 400) from error

    problem: Problem | None = None
    if problem_slug:
        problem = db.scalar(
            select(Problem)
            .where(Problem.slug == problem_slug)
            .options(
                selectinload(Problem.test_cases),
                joinedload(Problem.topic),
            )
        )
        if not problem:
            raise ApiError("Problem not found", 404)
        if not problem.is_published:
            raise ApiError("This problem is not available", 403)

    # Return job creation info - the API routes will create the job and enqueue it
    return {
        "job_id": None,  # Will be set by the API route / jobs service
        "status": JobStatus.QUEUED,
        "detail": "Submit job for execution. Use /api/jobs/{job_id} to poll status.",
    }
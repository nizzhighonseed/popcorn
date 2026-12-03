from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import CurrentUser
from app.rate_limit import enforce_rate_limit
from app.schemas import RunInput, SubmitInput
from app.models import JobStatus, Submission, JobRecord

router = APIRouter(tags=["execution"])


@router.post("/run")
def run_code(
    payload: RunInput,
    request: Request,
    user: CurrentUser,
    db: Session = Depends(get_db),
) -> dict:
    """Create an execution job and return job_id immediately for polling.
    
    Delegates to the canonical /api/jobs/run endpoint via the jobs router.
    API request handlers must not invoke Docker directly.
    """
    from app.api.jobs import create_run_job
    
    # Delegate to the jobs API which handles validation, auth, and enqueuing
    job_result = create_run_job(
        language=payload.language.value,
        source_code=payload.source_code,
        stdin=payload.custom_input or "",
        problem_id=None,
        custom_input=payload.custom_input,
        db=db,
    )
    
    # Also create a submission record linked to the job
    submission = Submission(
        id=job_result["job_id"],  # reuse job_id as submission id for now
        user_id=user.id,
        problem_id=None,
        kind="RUN",
        language=payload.language,
        source_code=payload.source_code,
        custom_input=payload.custom_input,
        status=JobStatus.QUEUED,
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)

    return {
        "job_id": job_result["job_id"],
        "status": JobStatus.QUEUED,
        "detail": "Job created. Poll /api/jobs/{job_id} for status.",
    }


@router.post("/submit")
def submit_code(
    payload: SubmitInput,
    user: CurrentUser,
    db: Session = Depends(get_db),
) -> dict:
    """Create an execution job and return job_id immediately for polling.
    
    Delegates to the canonical /api/jobs/submit endpoint via the jobs router.
    API request handlers must not invoke Docker directly.
    """
    from app.api.jobs import create_submit_job
    
    # Delegate to the jobs API which handles validation, auth, and enqueuing
    job_result = create_submit_job(
        language=payload.language.value,
        source_code=payload.source_code,
        stdin=payload.custom_input or "",
        problem_id=payload.problem_id,
        custom_input=payload.custom_input,
        db=db,
    )
    
    # Also create a submission record linked to the job
    submission = Submission(
        id=job_result["job_id"],
        user_id=user.id,
        problem_id=payload.problem_id,
        kind="SUBMIT",
        language=payload.language,
        source_code=payload.source_code,
        custom_input=payload.custom_input,
        status=JobStatus.QUEUED,
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)

    return {
        "job_id": job_result["job_id"],
        "status": JobStatus.QUEUED,
        "detail": "Job created. Poll /api/jobs/{job_id} for status.",
    }
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import JobRecord, Submission, SubmissionKind, Language, JobStatus, User
from app.config import settings
from app.deps import get_current_user
from app.rate_limit import enforce_rate_limit
from app.schemas import RunInput, SubmitInput

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def _validate_language(language: str) -> Language:
    """Validate and return Language enum, raises HTTPException if invalid."""
    try:
        return Language(language)
    except ValueError:
        raise HTTPException(status_code=400, detail="Unsupported language")


def _validate_source_code(source_code: str, max_length: int = 200_000) -> str:
    """Validate source code length."""
    if not source_code.strip():
        raise HTTPException(status_code=400, detail="Write some code before running it")
    if len(source_code) > max_length:
        raise HTTPException(
            status_code=413, detail=f"Code is too long (max {max_length:,} characters)"
        )
    return source_code


def _validate_stdin(custom_input: str, max_length: int = 20_000) -> str:
    """Validate custom stdin length."""
    if len(custom_input) > max_length:
        raise HTTPException(status_code=413, detail="Custom input is too long")
    return custom_input


@router.post("/run", status_code=201)
def create_run_job(
    payload: RunInput,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Create a run execution job and return a job_id immediately for polling.
    
    Requires authentication. User can only create jobs they own.
    Accepts camelCase JSON via Pydantic aliases (frontend convention).
    """
    # Enforce rate limit for run endpoint
    enforce_rate_limit(
        scope="job:run",
        identity=user.id,
        limit=settings.rate_limit_run,
        message="Too many run requests. Try again later.",
    )
    
    # Validate language via payload (RunInput already validates)
    lang_enum = payload.language
    
    # Validate source code via payload (RunInput already validates min_length=1)
    source_code = payload.source_code
    
    # Validate stdin via payload
    custom_input = payload.custom_input or ""
    stdin = _validate_stdin(custom_input, 20_000)
    
    # Create job owned by the user
    job_id = uuid.uuid4().hex
    result_key = f"job:{job_id}"
    
    job = JobRecord(
        id=job_id,
        status=JobStatus.QUEUED,
        language=lang_enum.value,
        source_code=source_code,
        stdin=stdin,
        problem_id=None,
        custom_input=custom_input or "",
        result_key=result_key,
        user_id=user.id,  # Associate job with user
    )
    
    db.add(job)
    try:
        _enqueue_job(job_id, language=lang_enum.value, source_code=source_code, stdin=stdin, problem_id=None, custom_input=custom_input)
    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=503, detail="The execution queue is unavailable. Please try again.") from error
    db.commit()
    
    # Enqueue job to Redis worker (no background thread from API)
    return {"job_id": job_id}


@router.post("/submit", status_code=201)
def create_submit_job(
    payload: SubmitInput,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Create a submit execution job and return a job_id immediately for polling.
    
    Requires authentication. User can only create jobs they own.
    Validates problem exists and is published.
    """
    # Enforce rate limit for submit endpoint
    enforce_rate_limit(
        scope="job:submit",
        identity=user.id,
        limit=settings.rate_limit_submit,
        message="Too many submit requests. Try again later.",
    )
    
    # Validate language via payload
    lang_enum = payload.language
    
    # Validate source code via payload
    source_code = payload.source_code
    
    # Validate problem_id for submit
    if not payload.problem_slug:
        raise HTTPException(status_code=400, detail="Problem slug required for submission")
    
    # Check problem exists and is published
    from app.models import Problem
    problem = db.scalar(
        select(Problem).where(Problem.slug == payload.problem_slug)
    )
    if not problem:
        raise HTTPException(status_code=404, detail="Problem not found")
    if not problem.is_published:
        raise HTTPException(status_code=403, detail="This problem is not available")
    
    # Validate stdin
    custom_input = payload.custom_input or ""
    stdin = _validate_stdin(custom_input, 20_000)
    
    # Create job owned by the user
    job_id = uuid.uuid4().hex
    result_key = f"job:{job_id}"
    
    job = JobRecord(
        id=job_id,
        status=JobStatus.QUEUED,
        language=lang_enum.value,
        source_code=source_code,
        stdin=stdin,
        problem_id=problem.id,
        custom_input=custom_input or "",
        result_key=result_key,
        user_id=user.id,  # Associate job with user
    )
    submission = Submission(
        user_id=user.id,
        problem_id=problem.id,
        job_id=job_id,
        kind=SubmissionKind.SUBMIT,
        language=lang_enum,
        source_code=source_code,
        custom_input=None,
        status=JobStatus.QUEUED,
    )
    db.add(job)
    db.add(submission)
    try:
        _enqueue_job(job_id, language=lang_enum.value, source_code=source_code, stdin=stdin, problem_id=problem.id, custom_input=custom_input)
    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=503, detail="The execution queue is unavailable. Please try again.") from error
    db.commit()
    
    return {"job_id": job_id}


@router.get("/{job_id}")
def get_job_status(
    job_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Poll for job status.
    
    Enforces ownership: user can only read jobs they created.
    """
    # Enforce ownership - user can only read their own jobs
    job = db.query(JobRecord).filter(JobRecord.id == job_id, JobRecord.user_id == user.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    return {
        "job_id": job.id,
        "status": job.status,
        "verdict": job.verdict,
        "stdout": job.stdout,
        "stderr": job.stderr,
        "compile_output": job.compile_output,
        "execution_time_ms": job.execution_time_ms,
        "memory_kb": job.memory_kb,
        "error_message": job.error_message,
        "created_at": job.created_at.isoformat() if job.created_at else None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
    }


def _enqueue_job(
    job_id: str,
    language: str,
    source_code: str,
    stdin: str,
    problem_id: str | None,
    custom_input: str,
) -> None:
    """Enqueue a job to the Redis worker queue.
    
    This is the only path that places jobs on Redis.
    The API never executes code directly.
    """
    import json
    
    job_data = json.dumps({
        "jobId": job_id,
        "language": language,
        "sourceCode": source_code,
        "stdin": stdin,
        "problemId": problem_id,
        "customInput": custom_input,
    })
    
    # Use the shared Redis queue key from settings
    import redis as redis_lib
    r = redis_lib.from_url(
        settings.redis_url, socket_connect_timeout=2, socket_timeout=5
    )
    r.rpush(settings.job_queue_key, job_data)

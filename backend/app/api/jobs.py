import json
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db, SessionLocal
from app.models import JobRecord, Submission, Language, JobStatus, User
from app.config import settings
from app.services.runner import get_execution_provider, RunRequest, RunResult
from app.worker.runner import execute_job as docker_execute_job
from app.deps import get_current_user
from app.rate_limit import enforce_rate_limit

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
    language: str,
    source_code: str,
    stdin: str = "",
    problem_id: str | None = None,
    custom_input: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Create a run execution job and return a job_id immediately for polling.
    
    Requires authentication. User can only create jobs they own.
    """
    # Validate language
    lang_enum = _validate_language(language)
    
    # Validate source code
    source_code = _validate_source_code(source_code, 200_000)
    
    # Validate stdin
    stdin = _validate_stdin(custom_input or "", 20_000)
    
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
    db.commit()
    
    # Enqueue job to Redis worker (no background thread from API)
    _enqueue_job(job_id, language, source_code, stdin, None, custom_input or "")
    
    return {"job_id": job_id}


@router.post("/submit", status_code=201)
def create_submit_job(
    language: str,
    source_code: str,
    stdin: str = "",
    problem_id: str | None = None,
    custom_input: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Create a submit execution job and return a job_id immediately for polling.
    
    Requires authentication. User can only create jobs they own.
    Validates problem exists and is published.
    """
    # Validate language
    lang_enum = _validate_language(language)
    
    # Validate source code
    source_code = _validate_source_code(source_code, 200_000)
    
    # Validate stdin
    stdin = _validate_stdin(custom_input or "", 20_000)
    
    # Validate problem_id for submit
    if not problem_id:
        raise HTTPException(status_code=400, detail="Problem ID required for submission")
    
    # Check problem exists and is published
    from app.models import Problem
    problem = db.scalar(
        select(Problem).where(Problem.slug == problem_id)
    )
    if not problem:
        raise HTTPException(status_code=404, detail="Problem not found")
    if not problem.is_published:
        raise HTTPException(status_code=403, detail="This problem is not available")
    
    # Create job owned by the user
    job_id = uuid.uuid4().hex
    result_key = f"job:{job_id}"
    
    job = JobRecord(
        id=job_id,
        status=JobStatus.QUEUED,
        language=lang_enum.value,
        source_code=source_code,
        stdin=stdin,
        problem_id=problem_id,
        custom_input=custom_input or "",
        result_key=result_key,
        user_id=user.id,  # Associate job with user
    )
    
    db.add(job)
    db.commit()
    
    # Enqueue job to Redis worker
    _enqueue_job(job_id, language, source_code, stdin, problem_id, custom_input or "")
    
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
    import threading
    
    job_data = json.dumps({
        "jobId": job_id,
        "language": language,
        "sourceCode": source_code,
        "stdin": stdin,
        "problemId": problem_id,
        "customInput": custom_input,
    })
    
    # Use the shared Redis queue key from settings
    r = __import__("redis").from_url(
        settings.redis_url, socket_connect_timeout=2, socket_timeout=5
    )
    r.rpush(settings.job_queue_key, job_data)
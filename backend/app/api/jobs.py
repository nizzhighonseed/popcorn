import json
import uuid
import threading
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db, SessionLocal
from app.models import JobRecord, Submission, Language, JobStatus
from app.config import settings
from app.services.runner import get_execution_provider, RunRequest, RunResult
from app.worker.runner import execute_job as docker_execute_job

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def create_job(language: str, source_code: str, stdin: str = "",
               problem_id: str | None = None, custom_input: str | None = None,
               db=None) -> dict[str, str]:
    """Create an execution job and return a job_id immediately.
    
    Dispatches to create_run_job or create_submit_job based on the presence of problem_id.
    """
    import threading as _threading
    
    job_id = uuid.uuid4().hex
    result_key = f"job:{job_id}"
    
    if problem_id:
        # Submit job
        job = JobRecord(
            id=job_id,
            status=JobStatus.QUEUED,
            language=language,
            source_code=source_code,
            stdin=stdin,
            problem_id=problem_id,
            custom_input=custom_input,
            result_key=result_key,
        )
    else:
        # Run job
        job = JobRecord(
            id=job_id,
            status=JobStatus.QUEUED,
            language=language,
            source_code=source_code,
            stdin=stdin,
            problem_id=None,
            custom_input=custom_input,
            result_key=result_key,
        )
    
    if db is not None:
        db.add(job)
        db.commit()
    
    # Start processing in background thread
    _threading.Thread(
        target=_process_job,
        args=(job_id, language, source_code, stdin or "", problem_id, custom_input or ""),
        daemon=True,
    ).start()
    
    return {"job_id": job_id}


@router.post("/run", status_code=201)
def create_run_job(
    language: str,
    source_code: str,
    stdin: str = "",
    problem_id: str | None = None,
    custom_input: str | None = None,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Create a run execution job and return a job_id immediately."""
    return create_job(
        language=language, source_code=source_code,
        stdin=stdin, problem_id=problem_id, custom_input=custom_input, db=db,
    )


@router.post("/submit", status_code=201)
def create_submit_job(
    language: str,
    source_code: str,
    stdin: str = "",
    problem_id: str | None = None,
    custom_input: str | None = None,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Create a submit execution job and return a job_id immediately."""
    return create_job(
        language=language, source_code=source_code,
        stdin=stdin, problem_id=problem_id, custom_input=custom_input, db=db,
    )


@router.get("/{job_id}")
def get_job_status(job_id: str, db: Session = Depends(get_db)) -> dict:
    """Poll for job status."""
    job = db.get(JobRecord, job_id)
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


def _process_job(
    job_id: str,
    language: str,
    source_code: str,
    stdin: str,
    problem_id: str | None,
    custom_input: str | None,
) -> None:
    """Process a job in the background thread."""
    from app.db import SessionLocal
    
    db = SessionLocal()
    try:
        # Update status to RUNNING
        job = db.get(JobRecord, job_id)
        if not job:
            return
        job.status = JobStatus.RUNNING
        db.commit()

        # Execute using the Docker worker
        provider = get_execution_provider()
        request = RunRequest(
            language=language,
            source_code=source_code,
            stdin=stdin,
            time_limit_ms=settings.runner_max_timeout_ms,
            memory_limit_mb=256,
        )

        result = docker_execute_job({"language": language, "sourceCode": source_code, "stdin": stdin})

        # Update job with results
        job = db.get(JobRecord, job_id)
        if not job:
            return

        job.status = JobStatus.COMPLETED
        job.verdict = result.get("verdict", "INTERNAL_ERROR")
        job.stdout = result.get("stdout", "")
        job.stderr = result.get("stderr", "")
        job.compile_output = result.get("compileOutput", "")
        job.execution_time_ms = result.get("executionTimeMs", 0)
        job.memory_kb = result.get("memoryKb", 0)
        job.error_message = result.get("errorMessage")
        job.completed_at = __import__("time").time()

        db.commit()
    except Exception as e:
        job = db.get(JobRecord, job_id)
        if job:
            job.status = JobStatus.FAILED
            job.error_message = str(e)
            job.completed_at = __import__("time").time()
            db.commit()
    finally:
        db.close()
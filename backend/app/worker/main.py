import json
import logging
import time
import uuid
from dataclasses import asdict, dataclass
from typing import Any
from datetime import datetime, timezone

import redis

from app.config import settings
from app.db import SessionLocal, engine, Base
from app.models import JobRecord, Submission, JobStatus
from app.services.runner import execute_job as docker_execute_job

logger = logging.getLogger(__name__)


def create_tables():
    """Create all tables including the jobs table."""
    Base.metadata.create_all(bind=engine)


def get_redis():
    """Get Redis client connection."""
    import redis as redis_lib
    return redis_lib.from_url(
        settings.redis_url, socket_connect_timeout=2, socket_timeout=5
    )


def process_jobs():
    """Background loop: poll Redis queue, execute jobs, store results."""
    r = get_redis()
    queue_key = settings.job_queue_key

    logger.info("[worker] Starting job processor loop...")

    while True:
        try:
            # Blocking pop from queue with 5s timeout
            raw = r.blpop(queue_key, timeout=5)
            if raw is None:
                continue

            _, job_data = raw
            job_dict = json.loads(job_data)
            job_id = job_dict.get("jobId") or job_dict.get("id")

            logger.info(f"[worker] Processing job {job_id}")

            # Update job status to RUNNING in DB
            db = SessionLocal()
            try:
                job = db.get(JobRecord, job_id)
                if not job:
                    logger.warning(f"[worker] Job {job_id} not found in DB")
                    continue

                job.status = JobStatus.RUNNING
                # Use timezone-aware UTC datetime
                job.running_at = datetime.now(timezone.utc)
                db.commit()

                # Execute the job using Docker worker (this is the only path)
                result = docker_execute_job(job_dict)

                # Update job with results
                job = db.get(JobRecord, job_id)
                if not job:
                    logger.warning(f"[worker] Job {job_id} not found after execution")
                    continue

                job.status = JobStatus.COMPLETED
                job.verdict = result.get("verdict", "INTERNAL_ERROR")
                job.stdout = result.get("stdout", "")
                job.stderr = result.get("stderr", "")
                job.compile_output = result.get("compileOutput", "")
                job.execution_time_ms = result.get("executionTimeMs", 0)
                job.memory_kb = result.get("memoryKb", 0)
                job.error_message = result.get("errorMessage")
                # Use timezone-aware UTC datetime
                job.completed_at = datetime.now(timezone.utc)

                # Also update submission status if linked
                submission = db.get(Submission, job_id)
                if submission:
                    submission.status = JobStatus.COMPLETED
                    submission.execution_time_ms = job.execution_time_ms
                    submission.memory_kb = job.memory_kb
                    submission.stdout = job.stdout
                    submission.stderr = job.stderr
                    submission.error_message = job.error_message

                db.commit()

                logger.info(f"[worker] Job {job_id} completed: verdict={job.verdict}")
            except Exception as e:
                logger.error(f"[worker] Job {job_id} failed: {e}")
                job = db.get(JobRecord, job_id)
                if job:
                    # Use safe terminal status on failure
                    job.status = JobStatus.FAILED
                    job.error_message = "An error occurred during execution"
                    job.completed_at = datetime.now(timezone.utc)
                    db.commit()
                # Also update submission if exists
                submission = db.get(Submission, job_id)
                if submission:
                    submission.status = JobStatus.FAILED
                    submission.error_message = "An error occurred during execution"
                    db.commit()
            finally:
                db.close()

        except Exception as e:
            logger.error(f"[worker] Unexpected error: {e}")
            time.sleep(1)  # Prevent tight loop on catastrophic failure
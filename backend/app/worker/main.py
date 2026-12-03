import json
import logging
import time
from datetime import datetime, timezone

import redis

from app.config import settings
from app.db import SessionLocal, engine, Base
from app.models import JobRecord, Submission, TestCase, TestResult, JobStatus
from app.worker.runner import execute_job as docker_execute_job
from app.normalize import outputs_match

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

                submission = db.query(Submission).filter(Submission.job_id == job_id).one_or_none()
                if submission:
                    tests = db.query(TestCase).filter(TestCase.problem_id == submission.problem_id).order_by(TestCase.order).all()
                    results = []
                    for test in tests:
                        test_job = {**job_dict, "stdin": test.input}
                        run = docker_execute_job(test_job)
                        passed = run["verdict"] == "ACCEPTED" and outputs_match(run["stdout"], test.expected_output)
                        results.append((test, run, passed))
                    passed_count = sum(1 for _, _, passed in results if passed)
                    total = len(results)
                    if total and passed_count == total:
                        verdict = "ACCEPTED"
                    elif passed_count:
                        verdict = "PARTIAL_SUCCESS"
                    elif total == 0:
                        verdict = "INTERNAL_ERROR"
                    else:
                        exec_verdict = next(
                            (run["verdict"] for _, run, _ in results if run["verdict"] != "ACCEPTED"),
                            None,
                        )
                        verdict = exec_verdict or "WRONG_ANSWER"
                    result = results[-1][1] if results else {"stdout":"", "stderr":"", "compileOutput":"", "executionTimeMs":0, "memoryKb":0, "errorMessage":"No tests configured"}
                    result.update({"verdict": verdict, "passedTests": passed_count, "totalTests": total, "score": round(100 * passed_count / total) if total else 0})
                    for test, run, passed in results:
                        db.add(TestResult(submission_id=submission.id, test_case_id=test.id, order=test.order, is_sample=test.is_sample, passed=passed, input=test.input if test.is_sample else None, expected_output=test.expected_output if test.is_sample else None, actual_output=run["stdout"] if test.is_sample else None, stderr=run["stderr"], execution_time_ms=run["executionTimeMs"], memory_kb=run["memoryKb"]))
                else:
                    result = docker_execute_job(job_dict)

                # Update job with results
                job = db.get(JobRecord, job_id)
                if not job:
                    logger.warning(f"[worker] Job {job_id} not found after execution")
                    continue

                job.status = (
                    JobStatus.TIMED_OUT
                    if result.get("verdict") == "TIME_LIMIT_EXCEEDED"
                    else JobStatus.COMPLETED
                )
                job.verdict = result.get("verdict", "INTERNAL_ERROR")
                job.stdout = result.get("stdout", "")
                job.stderr = result.get("stderr", "")
                job.compile_output = result.get("compileOutput", "")
                job.execution_time_ms = result.get("executionTimeMs", 0)
                job.memory_kb = result.get("memoryKb", 0)
                job.error_message = result.get("errorMessage")
                job.passed_tests = result.get("passedTests", 0)
                job.total_tests = result.get("totalTests", 1)
                job.score = result.get("score", 100 if result.get("verdict") == "ACCEPTED" else 0)
                # Use timezone-aware UTC datetime
                job.completed_at = datetime.now(timezone.utc)

                # Also update submission status if linked
                if submission:
                    submission.status = job.status
                    submission.passed_tests = job.passed_tests
                    submission.total_tests = job.total_tests
                    submission.score = job.score
                    submission.compile_output = job.compile_output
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
                # Also update submission if exists (linked via submissions.job_id)
                submission = db.query(Submission).filter(Submission.job_id == job_id).one_or_none()
                if submission:
                    submission.status = JobStatus.FAILED
                    submission.error_message = "An error occurred during execution"
                    db.commit()
            finally:
                db.close()

        except Exception as e:
            logger.error(f"[worker] Unexpected error: {e}")
            time.sleep(1)  # Prevent tight loop on catastrophic failure

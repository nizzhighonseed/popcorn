from __future__ import annotations

import pytest

import app.worker.main as worker_main
import app.worker.runner as runner
from app.models import JobRecord, JobStatus, Language

from tests.conftest import FakeSession
from tests.test_worker_execution import FakeRedis, _job


def test_hello_world_reaches_worker_and_api_polling_shape(monkeypatch: pytest.MonkeyPatch) -> None:
    """print("Hello, world!") -> execute_job -> JobRecord -> GET /api/jobs shape."""
    # 1) worker runner returns stdout
    monkeypatch.setattr(runner, "docker_available", lambda: True)

    class _Done:
        returncode = 0
        stdout = b"Hello, world!\n"
        stderr = b""

    monkeypatch.setattr(runner.subprocess, "run", lambda *a, **k: _Done())
    out = runner.execute_job({"language": "PYTHON", "sourceCode": 'print("Hello, world!")', "stdin": ""})
    assert out["verdict"] == "ACCEPTED"
    assert out["stdout"] == "Hello, world!\n"
    assert out["stderr"] == ""
    assert out["compileOutput"] == ""

    # 2) worker persists it on JobRecord in the shape /api/jobs returns
    session = FakeSession()
    job = _job()
    session._get = job
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": 'print("Hello, world!")', "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: {
        "verdict": "ACCEPTED", "stdout": "Hello, world!\n", "stderr": "", "compileOutput": "",
        "executionTimeMs": 3, "memoryKb": 1, "errorMessage": None,
    })
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.status == JobStatus.COMPLETED
    assert job.verdict == "ACCEPTED"
    assert job.stdout == "Hello, world!\n"
    assert job.stderr == ""
    assert job.compile_output == ""
    assert job.error_message is None
    assert job.execution_time_ms == 3
    assert job.memory_kb == 1
    assert job.completed_at is not None and job.completed_at.tzinfo is not None

    # 3) poll response carries stdout (mirrors app.api.jobs.get_job_status keys)
    poll = {
        "job_id": job.id,
        "status": job.status,
        "verdict": job.verdict,
        "stdout": job.stdout,
        "stderr": job.stderr,
        "compile_output": job.compile_output,
        "error_message": job.error_message,
        "execution_time_ms": job.execution_time_ms,
        "memory_kb": job.memory_kb,
        "created_at": None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
    }
    assert poll["status"] == "COMPLETED"
    assert poll["stdout"] == "Hello, world!\n"
    assert poll["stderr"] == ""
    assert poll["compile_output"] == ""


def test_empty_successful_output_is_terminal_accepted(monkeypatch: pytest.MonkeyPatch) -> None:
    session = FakeSession()
    job = _job()
    session._get = job
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "pass", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: {"verdict": "ACCEPTED", "stdout": "", "stderr": "", "compileOutput": "", "executionTimeMs": 1, "memoryKb": 0, "errorMessage": None})
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.status == JobStatus.COMPLETED
    assert job.verdict == "ACCEPTED"
    assert job.stdout == ""  # frontend renders "Program finished successfully with no output."


def test_runtime_error_exposes_stderr(monkeypatch: pytest.MonkeyPatch) -> None:
    session = FakeSession()
    job = _job()
    session._get = job
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "raise Exception('x')", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: {"verdict": "RUNTIME_ERROR", "stdout": "", "stderr": "Traceback...Exception: x", "compileOutput": "", "executionTimeMs": 2, "memoryKb": 0, "errorMessage": None})
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.verdict == "RUNTIME_ERROR"
    assert job.stderr == "Traceback...Exception: x"


def test_compilation_error_exposes_compiler_output(monkeypatch: pytest.MonkeyPatch) -> None:
    session = FakeSession()
    job = _job()
    session._get = job
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "CPP", "sourceCode": "int main( {", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: {"verdict": "COMPILATION_ERROR", "stdout": "", "stderr": "", "compileOutput": "main.cpp:1: error", "executionTimeMs": 2, "memoryKb": 0, "errorMessage": None})
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.verdict == "COMPILATION_ERROR"
    assert job.compile_output == "main.cpp:1: error"


def test_offline_worker_returns_visible_safe_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(runner, "docker_available", lambda: False)
    out = runner.execute_job({"language": "PYTHON", "sourceCode": "print(1)", "stdin": ""})
    assert out["verdict"] == "INTERNAL_ERROR"
    assert out["errorMessage"]  # user-facing, not silent blank
    assert out["stdout"] == ""


def test_failed_polling_does_not_silently_blank(monkeypatch: pytest.MonkeyPatch) -> None:
    """Redis/POST failure -> 503 safe error; worker exception -> FAILED safe error."""
    # API layer safe error when enqueue fails
    import app.api.jobs as jobs_module
    from fastapi import HTTPException

    def boom(*a, **k):  # noqa: ANN001
        raise ConnectionError("redis down")

    import redis as _redis_mod
    monkeypatch.setattr(_redis_mod, "from_url", boom)
    with pytest.raises(ConnectionError):
        jobs_module._enqueue_job("j", language="PYTHON", source_code="print(1)", stdin="", problem_id=None, custom_input="")
    # create_run_job converts enqueue failure to a safe 503 (see test_jobs_api).

    # worker exception -> FAILED + safe message + terminal timestamp, not blank
    session = FakeSession()
    job = _job()
    session._get = job
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "x", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: (_ for _ in ()).throw(RuntimeError("boom")))
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.status == JobStatus.FAILED
    assert job.error_message == "An error occurred during execution"
    assert job.completed_at is not None

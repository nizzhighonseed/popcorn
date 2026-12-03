from __future__ import annotations

import json

import pytest

import app.worker.main as worker_main
from app.models import JobRecord, JobStatus, Language, Submission, SubmissionKind, TestCase as TestCaseModel

from tests.conftest import FakeSession

RUN_OK = {
    "verdict": "ACCEPTED",
    "stdout": "3",
    "stderr": "",
    "compileOutput": "",
    "executionTimeMs": 5,
    "memoryKb": 10,
    "errorMessage": None,
}


class FakeRedis:
    def __init__(self, payloads):  # noqa: ANN001
        self._payloads = list(payloads)

    def blpop(self, key, timeout=5):  # noqa: ANN001
        if self._payloads:
            return (key.encode(), json.dumps(self._payloads.pop(0)).encode())
        raise KeyboardInterrupt


def _job(job_id="job-1", user_id="user-1", problem_id="prob-1") -> JobRecord:
    return JobRecord(
        id=job_id,
        status=JobStatus.QUEUED,
        language=Language.PYTHON.value,
        source_code="print(1+2)",
        stdin="",
        problem_id=problem_id,
        result_key=f"job:{job_id}",
        user_id=user_id,
    )


def _submission(job_id="job-1", user_id="user-1", problem_id="prob-1") -> Submission:
    return Submission(
        id="sub-1",
        user_id=user_id,
        problem_id=problem_id,
        kind=SubmissionKind.SUBMIT,
        language=Language.PYTHON,
        source_code="print(1+2)",
        status=JobStatus.QUEUED,
        job_id=job_id,
    )


# app.models.TestCase starts with "Test"; do not let pytest collect it.
TestCaseModel.__test__ = False


def _testcase(tid, order, inp, expected, is_sample=True, problem_id="prob-1") -> TestCaseModel:
    return TestCaseModel(
        id=tid,
        problem_id=problem_id,
        input=inp,
        expected_output=expected,
        is_sample=is_sample,
        order=order,
    )


def _run_worker(monkeypatch, session, payload, run_result=None, tests=None, submission=None):
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([payload]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda job: dict(run_result or RUN_OK))
    session._get = _job()
    session._one_or_none = submission
    session._all = tests or []
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass


def test_worker_updates_job_status_verdict_timestamps_outputs(monkeypatch) -> None:
    session = FakeSession()
    job = _job()
    session._get = job
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "print(3)", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda job: dict(RUN_OK))
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass

    assert job.status == JobStatus.COMPLETED
    assert job.verdict == "ACCEPTED"
    assert job.stdout == "3"
    assert job.stderr == ""
    assert job.compile_output == ""
    assert job.execution_time_ms == 5
    assert job.memory_kb == 10
    assert job.running_at is not None
    assert job.completed_at is not None


def test_worker_error_sets_failed(monkeypatch) -> None:
    session = FakeSession()
    job = _job()
    session._get = job
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "x", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda job: (_ for _ in ()).throw(RuntimeError("boom")))
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.status == JobStatus.FAILED
    assert job.error_message == "An error occurred during execution"


def test_submit_creates_linked_submission_and_saves_test_results(monkeypatch) -> None:
    session = FakeSession()
    job = _job()
    submission = _submission()
    tests = [_testcase("t1", 1, "1 2", "3", True), _testcase("t2", 2, "5 5", "10", False)]
    session._get = job
    session._one_or_none = submission
    session._all = tests

    captured = []

    def fake_exec(job_dict):  # noqa: ANN001
        captured.append(job_dict["stdin"])
        return dict(RUN_OK, stdout=str(int(job_dict["stdin"].split()[0]) + int(job_dict["stdin"].split()[1])))

    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "...", "stdin": "", "problemId": "prob-1"}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", fake_exec)
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass

    # submission linked via job_id, status + score updated
    assert submission.status == JobStatus.COMPLETED
    assert submission.total_tests == 2
    # stdin per test
    assert "1 2" in captured and "5 5" in captured
    # one TestResult per test, hidden test input/expected not retained on the object passed for hidden
    added = [o for o in session.added if isinstance(o, type(tests[0])) or o.__class__.__name__ == "TestResult"]
    results = [o for o in session.added if o.__class__.__name__ == "TestResult"]
    assert len(results) == 2
    hidden = [r for r in results if not r.is_sample][0]
    assert hidden.input is None
    assert hidden.expected_output is None
    assert hidden.actual_output is None


def test_wrong_answer_partial_and_accepted_verdicts(monkeypatch) -> None:
    # wrong answer: ran OK but output mismatch -> WRONG_ANSWER
    session = FakeSession()
    job = _job(); sub = _submission()
    session._get = job; session._one_or_none = sub
    session._all = [_testcase("t1", 1, "1", "999")]
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "print(1)", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: dict(RUN_OK, stdout="1"))
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.verdict == "WRONG_ANSWER"

    # partial success: one of two passes
    session = FakeSession()
    job = _job(); sub = _submission()
    session._get = job; session._one_or_none = sub
    session._all = [_testcase("t1", 1, "1", "1"), _testcase("t2", 2, "1", "999", False)]
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "print(1)", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: dict(RUN_OK, stdout="1"))
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.verdict == "PARTIAL_SUCCESS"
    assert job.passed_tests == 1
    assert job.total_tests == 2

    # accepted: all pass
    session = FakeSession()
    job = _job(); sub = _submission()
    session._get = job; session._one_or_none = sub
    session._all = [_testcase("t1", 1, "1", "1"), _testcase("t2", 2, "1", "1", False)]
    monkeypatch.setattr(worker_main, "get_redis", lambda: FakeRedis([{"jobId": "job-1", "language": "PYTHON", "sourceCode": "print(1)", "stdin": ""}]))
    monkeypatch.setattr(worker_main, "SessionLocal", lambda: session)
    monkeypatch.setattr(worker_main, "docker_execute_job", lambda j: dict(RUN_OK, stdout="1"))
    try:
        worker_main.process_jobs()
    except KeyboardInterrupt:
        pass
    assert job.verdict == "ACCEPTED"
    assert job.score == 100

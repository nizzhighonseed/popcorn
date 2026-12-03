from __future__ import annotations

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import app.api.jobs as jobs_module
from app.db import get_db
from app.deps import get_current_user
from app.main import app
from app.models import Language, Problem, Role, User

from tests.conftest import FakeSession


def _user() -> User:
    return User(
        id="user-1",
        email="student@example.com",
        password_hash="x",
        name="Student",
        role=Role.STUDENT,
        preferred_languages=[],
    )


@pytest.fixture
def client(fake_session: FakeSession, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    app.dependency_overrides[get_db] = lambda: fake_session
    app.dependency_overrides[get_current_user] = _user
    monkeypatch.setattr(jobs_module, "enforce_rate_limit", lambda **kwargs: None)
    monkeypatch.setattr(jobs_module, "_enqueue_job", lambda *args, **kwargs: None)
    test_client = TestClient(app)
    try:
        yield test_client
    finally:
        app.dependency_overrides.clear()


def test_unauthenticated_run_returns_401(fake_session: FakeSession) -> None:
    app.dependency_overrides[get_db] = lambda: fake_session
    app.dependency_overrides.pop(get_current_user, None)
    try:
        with TestClient(app) as c:
            resp = c.post(
                "/api/jobs/run",
                json={"language": "PYTHON", "sourceCode": "print('hi')", "customInput": ""},
            )
        assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_unauthenticated_submit_returns_401(fake_session: FakeSession) -> None:
    app.dependency_overrides[get_db] = lambda: fake_session
    app.dependency_overrides.pop(get_current_user, None)
    try:
        with TestClient(app) as c:
            resp = c.post(
                "/api/jobs/submit",
                json={
                    "language": "PYTHON",
                    "sourceCode": "print(1)",
                    "problemSlug": "example-problem",
                    "customInput": "",
                },
            )
        assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_camelcase_body_accepted_for_run(client: TestClient) -> None:
    resp = client.post(
        "/api/jobs/run",
        json={"language": "PYTHON", "sourceCode": "print('hello')", "customInput": ""},
    )
    assert resp.status_code == 201, resp.text
    assert "job_id" in resp.json()


def test_camelcase_body_accepted_for_submit(client: TestClient, fake_session: FakeSession) -> None:
    fake_session._scalar = Problem(
        id="prob-1",
        slug="example-problem",
        title="Example",
        statement="Do a thing.",
        constraints="",
        difficulty="EASY",
        is_published=True,
    )
    resp = client.post(
        "/api/jobs/submit",
        json={
            "language": "PYTHON",
            "sourceCode": "print('hello')",
            "problemSlug": "example-problem",
            "customInput": "",
        },
    )
    assert resp.status_code == 201, resp.text
    assert "job_id" in resp.json()


@pytest.mark.parametrize(
    "body",
    [
        {"language": "COBOL", "sourceCode": "print(1)"},
        {"language": "PYTHON", "sourceCode": ""},
        {"language": "PYTHON", "sourceCode": "   "},
        {"language": "PYTHON", "sourceCode": "x" * 200_001},
        {"language": "PYTHON", "sourceCode": "print(1)", "customInput": "x" * 20_001},
    ],
)
def test_invalid_run_bodies_rejected(client: TestClient, body: dict) -> None:
    resp = client.post("/api/jobs/run", json=body)
    assert resp.status_code in (400, 413, 422), resp.text


def test_redis_enqueue_failure_returns_safe_error(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, fake_session: FakeSession
) -> None:
    def boom(*args, **kwargs):  # noqa: ANN001, ANN002, ANN003
        raise ConnectionError("redis down")

    monkeypatch.setattr(jobs_module, "_enqueue_job", boom)
    resp = client.post(
        "/api/jobs/run",
        json={"language": "PYTHON", "sourceCode": "print(1)"},
    )
    assert resp.status_code == 503, resp.text
    assert "redis down" not in resp.text.lower()
    assert fake_session.rolled_back >= 1


def test_api_jobs_never_invoke_docker_directly() -> None:
    assert not hasattr(jobs_module, "execute_job")
    assert not hasattr(jobs_module, "docker_execute_job")
    src = open(jobs_module.__file__, encoding="utf-8").read()
    assert "app.worker.runner" not in src
    assert "app.services.runner" not in src


def test_job_ownership_scoping(fake_session: FakeSession) -> None:
    app.dependency_overrides[get_db] = lambda: fake_session
    app.dependency_overrides[get_current_user] = _user
    fake_session._first = None  # no job matching (id, user_id)
    try:
        with TestClient(app) as c:
            resp = c.get("/api/jobs/some-other-users-job")
        assert resp.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_job_poll_requires_auth(fake_session: FakeSession) -> None:
    app.dependency_overrides[get_db] = lambda: fake_session
    app.dependency_overrides.pop(get_current_user, None)
    try:
        with TestClient(app) as c:
            resp = c.get("/api/jobs/anything")
        assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_poll_hides_hidden_test_details(fake_session: FakeSession) -> None:
    from app.models import JobRecord, JobStatus

    app.dependency_overrides[get_db] = lambda: fake_session
    app.dependency_overrides[get_current_user] = _user
    job = JobRecord(
        id="job-1",
        status=JobStatus.COMPLETED,
        language=Language.PYTHON.value,
        source_code="print(1)",
        stdin="",
        result_key="job:job-1",
        user_id="user-1",
    )
    job.verdict = "ACCEPTED"
    job.stdout = "1"
    job.stderr = ""
    job.compile_output = ""
    fake_session._first = job
    try:
        with TestClient(app) as c:
            resp = c.get("/api/jobs/job-1")
        assert resp.status_code == 200, resp.text
        data = resp.json()
        body = resp.text
        for leak in ("hidden", "expected_output", "expectedOutput", "test_case_id", "testCaseId"):
            assert leak not in body, leak
        assert data["status"] == "COMPLETED"
    finally:
        app.dependency_overrides.clear()

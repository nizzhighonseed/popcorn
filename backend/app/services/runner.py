from __future__ import annotations

import json
import logging
import time
import uuid
from dataclasses import asdict, dataclass
from typing import Any, Protocol

import redis

from app.config import settings

logger = logging.getLogger(__name__)


@dataclass
class RunRequest:
    language: str
    source_code: str
    stdin: str
    time_limit_ms: int
    memory_limit_mb: int


@dataclass
class RunResult:
    stdout: str = ""
    stderr: str = ""
    compile_output: str = ""
    exit_code: int | None = None
    timed_out: bool = False
    execution_time_ms: int = 0
    memory_kb: int = 0
    verdict: str = "INTERNAL_ERROR"
    error_message: str | None = None
    runner: str = "unavailable"


class ExecutionProvider(Protocol):
    name: str

    def is_available(self) -> bool: ...

    def run(self, request: RunRequest) -> RunResult: ...


def empty_result(runner: str, verdict: str, error_message: str) -> RunResult:
    return RunResult(verdict=verdict, error_message=error_message, runner=runner)


class UnavailableProvider:
    name = "unavailable"

    def __init__(self, reason: str | None = None):
        self.reason = reason or (
            "No secure code-execution backend is configured. Start the Docker "
            "worker and Redis to enable running code."
        )

    def is_available(self) -> bool:
        return False

    def run(self, request: RunRequest) -> RunResult:
        return empty_result(self.name, "INTERNAL_ERROR", self.reason)


class RedisQueueProvider:
    """Submit code to Redis; the Docker worker executes it and writes results.

    The API process never executes untrusted code. This provider only enqueues
    jobs and polls for the worker's result.
    """

    name = "docker-worker"

    def __init__(self, client: redis.Redis | None = None):
        self._client = client

    def _redis(self) -> redis.Redis:
        if self._client is None:
            self._client = redis.Redis.from_url(
                settings.redis_url, socket_connect_timeout=2, socket_timeout=5
            )
        return self._client

    def is_available(self) -> bool:
        if not settings.runner_enabled:
            return False
        try:
            return bool(self._redis().ping())
        except redis.RedisError:
            return False

    def run(self, request: RunRequest) -> RunResult:
        if not self.is_available():
            return empty_result(
                self.name,
                "INTERNAL_ERROR",
                "The code execution worker is offline. Ask an administrator to "
                "start Redis and the Docker worker.",
            )

        job_id = uuid.uuid4().hex
        result_key = f"{settings.job_result_prefix}{job_id}"
        payload = {
            "jobId": job_id,
            "language": request.language,
            "sourceCode": request.source_code,
            "stdin": request.stdin,
            "timeLimitMs": request.time_limit_ms,
            "memoryLimitMb": request.memory_limit_mb,
        }

        try:
            client = self._redis()
            client.rpush(settings.job_queue_key, json.dumps(payload))
        except redis.RedisError as error:
            logger.warning("[runner] failed to enqueue job: %s", error)
            return empty_result(
                self.name,
                "INTERNAL_ERROR",
                "Could not reach the code execution queue. Please try again.",
            )

        deadline = time.time() + settings.job_timeout_seconds
        interval = max(settings.judge_poll_interval_ms, 50) / 1000

        while time.time() < deadline:
            try:
                raw = client.get(result_key)
            except redis.RedisError as error:
                logger.warning("[runner] failed to read job result: %s", error)
                return empty_result(
                    self.name,
                    "INTERNAL_ERROR",
                    "Lost connection to the code execution queue.",
                )
            if raw:
                try:
                    data = json.loads(raw)
                except json.JSONDecodeError:
                    return empty_result(
                        self.name, "INTERNAL_ERROR", "The worker returned an invalid result."
                    )
                return RunResult(
                    stdout=data.get("stdout", ""),
                    stderr=data.get("stderr", ""),
                    compile_output=data.get("compileOutput", ""),
                    exit_code=data.get("exitCode"),
                    timed_out=bool(data.get("timedOut")),
                    execution_time_ms=int(data.get("executionTimeMs", 0)),
                    memory_kb=int(data.get("memoryKb", 0)),
                    verdict=data.get("verdict", "INTERNAL_ERROR"),
                    error_message=data.get("errorMessage"),
                    runner=data.get("runner", self.name),
                )
            time.sleep(interval)

        return empty_result(
            self.name,
            "INTERNAL_ERROR",
            "The code execution worker did not respond in time. Please try again.",
        )


def get_execution_provider() -> ExecutionProvider:
    if not settings.runner_enabled:
        return UnavailableProvider("Code execution is disabled on this server.")
    return RedisQueueProvider()


def request_to_payload(request: RunRequest) -> dict[str, Any]:
    return asdict(request)

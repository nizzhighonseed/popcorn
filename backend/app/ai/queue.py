from __future__ import annotations

import json
import logging
import uuid
from typing import Any

import redis

from app.ai.heuristic import AnalyzeInput
from app.config import settings

logger = logging.getLogger(__name__)


def _client() -> redis.Redis:
    return redis.Redis.from_url(
        settings.redis_url,
        socket_connect_timeout=1,
        socket_timeout=2,
        decode_responses=True,
    )


def enqueue_analysis(submission_id: str, data: AnalyzeInput) -> bool:
    """Queue only a bounded, relevant slice of code and execution metadata."""
    max_code = settings.ai_max_code_characters
    code = data.source_code[:max_code]
    payload = {
        "kind": "analysis",
        "jobId": submission_id,
        "submissionId": submission_id,
        "input": {
            "language": data.language,
            "source_code": code,
            "verdict": data.verdict,
            "compile_output": (data.compile_output or "")[:1200],
            "stderr": (data.stderr or "")[:1200],
            "stdout": (data.stdout or "")[:800],
            "problem_title": data.problem_title,
            "problem_topic": data.problem_topic,
            "failed_test_count": data.failed_test_count,
            "total_test_count": data.total_test_count,
        },
        "truncated": len(data.source_code) > max_code,
    }
    try:
        _client().rpush(settings.ai_queue_key, json.dumps(payload, separators=(",", ":")))
        return True
    except redis.RedisError as error:
        logger.info("[ai] analysis queue unavailable (%s)", type(error).__name__)
        return False


def enqueue_explanation(
    user_id: str, params: dict[str, str | None]
) -> str | None:
    job_id = uuid.uuid4().hex
    bounded = {key: (value or "")[:1200] for key, value in params.items()}
    payload = {"kind": "explanation", "jobId": job_id, "userId": user_id, "params": bounded}
    try:
        client = _client()
        client.set(f"popcorn:ai:explain-owner:{job_id}", user_id, ex=300)
        client.rpush(settings.ai_queue_key, json.dumps(payload, separators=(",", ":")))
        return job_id
    except redis.RedisError as error:
        logger.info("[ai] explanation queue unavailable (%s)", type(error).__name__)
        return None


def read_explanation(user_id: str, job_id: str) -> dict[str, Any] | None:
    if len(job_id) != 32 or any(char not in "0123456789abcdef" for char in job_id.lower()):
        return None
    try:
        client = _client()
        owner = client.get(f"popcorn:ai:explain-owner:{job_id}")
        if owner != user_id:
            return None
        raw = client.get(f"popcorn:ai:explain-result:{job_id}")
        if not raw:
            return {"status": "pending"}
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else None
    except (redis.RedisError, json.JSONDecodeError) as error:
        logger.info("[ai] explanation status unavailable (%s)", type(error).__name__)
        return {"status": "unavailable"}


def store_explanation(client: redis.Redis, job_id: str, result: dict[str, Any]) -> None:
    client.set(
        f"popcorn:ai:explain-result:{job_id}",
        json.dumps(result, separators=(",", ":")),
        ex=300,
    )

from __future__ import annotations

import json
import logging
import signal
import sys
import time
import uuid
from typing import Any

import redis
from sqlalchemy import select

from app.ai.heuristic import AnalyzeInput
from app.ai.llm import llm_analyze, llm_explain_issue
from app.ai.queue import store_explanation
from app.ai.service import heuristic_explain
from app.config import settings
from app.db import SessionLocal
from app.models import AnalysisSource, CodeAnalysis

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("ai-worker")
_running = True
_LOCK_KEY = "popcorn:ai:inference-lock"
_RELEASE_LOCK = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end"


def _stop(signum: int, frame: Any) -> None:
    global _running
    _running = False
    logger.info("AI worker shutdown requested")


def _update_analysis(submission_id: str, result: dict[str, Any] | None, truncated: bool) -> None:
    with SessionLocal() as db:
        row = db.scalar(select(CodeAnalysis).where(CodeAnalysis.submission_id == submission_id))
        if not row:
            return
        if result is None:
            row.ai_status = "unavailable"
            row.ai_truncated = truncated
        else:
            row.summary = result["summary"]
            row.issues = result["issues"]
            row.time_complexity = result.get("time_complexity")
            row.space_complexity = result.get("space_complexity")
            row.improved_example = result.get("improved_example")
            row.source = AnalysisSource.AI
            row.model = settings.ai_model
            row.ai_status = "ready"
            row.ai_truncated = truncated
        db.commit()


def _process(client: redis.Redis, job: dict[str, Any]) -> None:
    kind = job.get("kind")
    job_id = str(job.get("jobId", ""))
    if kind == "analysis":
        submission_id = str(job.get("submissionId", ""))
        raw_input = job.get("input")
        if not submission_id or not isinstance(raw_input, dict):
            return
        truncated = bool(job.get("truncated"))
        try:
            data = AnalyzeInput(**raw_input)
            result = llm_analyze(data)
        except Exception as error:
            logger.warning("[ai] analysis failed for %s (%s)", submission_id, type(error).__name__)
            result = None
        _update_analysis(submission_id, result, truncated)
        logger.info("[ai] analysis %s for submission %s", "ready" if result else "unavailable", submission_id)
        return

    if kind == "explanation" and job_id:
        params = job.get("params")
        if not isinstance(params, dict):
            return
        try:
            explanation = llm_explain_issue({str(key): str(value) for key, value in params.items()})
        except Exception as error:
            logger.warning("[ai] detailed explanation failed (%s)", type(error).__name__)
            explanation = None
        if explanation:
            result = {"status": "ready", "source": "AI", "explanation": explanation[:4_000]}
        else:
            issue = {
                "explanation": params.get("explanation", ""),
                "how_to_fix": params.get("how_to_fix", ""),
                "example": params.get("example", ""),
            }
            result = {"status": "unavailable", "source": "HEURISTIC", "explanation": heuristic_explain(issue)}
        store_explanation(client, job_id, result)
        return

    logger.warning("Skipping unsupported AI job type")


def main() -> int:
    global _running
    signal.signal(signal.SIGINT, _stop)
    signal.signal(signal.SIGTERM, _stop)
    client = redis.Redis.from_url(settings.redis_url, socket_connect_timeout=5, socket_timeout=None, decode_responses=True)
    logger.info("Local AI worker listening (runtime=%s, model=%s, concurrency=%s)", settings.ai_runtime, settings.ai_model, settings.ai_max_concurrent_requests)

    while _running:
        try:
            item = client.blpop(settings.ai_queue_key, timeout=5)
        except redis.RedisError as error:
            logger.warning("[ai] Redis queue unavailable (%s)", type(error).__name__)
            continue
        if not item:
            continue

        _, raw = item
        try:
            job = json.loads(raw)
        except json.JSONDecodeError:
            logger.warning("Skipping invalid AI job payload")
            continue

        lock_token = uuid.uuid4().hex
        lock_ttl = max(settings.ai_request_timeout_seconds + 30, 120)
        try:
            if not client.set(_LOCK_KEY, lock_token, nx=True, ex=lock_ttl):
                client.rpush(settings.ai_queue_key, raw)
                time.sleep(0.5)
                continue
            _process(client, job)
        except redis.RedisError as error:
            logger.warning("[ai] job could not be completed (%s)", type(error).__name__)
        finally:
            try:
                client.eval(_RELEASE_LOCK, 1, _LOCK_KEY, lock_token)
            except redis.RedisError:
                pass

    return 0


if __name__ == "__main__":
    sys.exit(main())

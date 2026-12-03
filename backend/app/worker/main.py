from __future__ import annotations

import json
import logging
import signal
import sys

import redis

from app.config import settings
from app.worker.runner import execute_job

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("worker")

_running = True


def _stop(signum, frame):  # noqa: ANN001
    global _running
    _running = False
    logger.info("Shutdown requested")


def main() -> int:
    signal.signal(signal.SIGINT, _stop)
    signal.signal(signal.SIGTERM, _stop)

    client = redis.Redis.from_url(
        settings.redis_url, socket_connect_timeout=5, socket_timeout=None
    )
    logger.info("Worker listening on %s (queue=%s)", settings.redis_url, settings.job_queue_key)

    while _running:
        try:
            item = client.blpop(settings.job_queue_key, timeout=5)
        except redis.RedisError as error:
            logger.warning("Redis error: %s", error)
            continue

        if not item:
            continue

        _, raw = item
        try:
            job = json.loads(raw)
        except json.JSONDecodeError:
            logger.warning("Skipping invalid job payload")
            continue

        job_id = str(job.get("jobId", ""))
        if not job_id:
            logger.warning("Skipping job without id")
            continue

        logger.info("Executing job %s (%s)", job_id, job.get("language"))
        result = execute_job(job)
        try:
            client.set(
                f"{settings.job_result_prefix}{job_id}",
                json.dumps(result),
                ex=settings.job_result_ttl_seconds,
            )
        except redis.RedisError as error:
            logger.warning("Failed to store result for %s: %s", job_id, error)

    return 0


if __name__ == "__main__":
    sys.exit(main())

from __future__ import annotations

import logging
from typing import Any
from urllib.parse import urlparse

import httpx

from app.config import settings

logger = logging.getLogger(__name__)


def _model_matches(configured: str, available: str) -> bool:
    configured = configured.strip().lower()
    available = available.strip().lower()
    return available == configured or available.split(":", 1)[0] == configured.split(":", 1)[0]


def local_ai_status() -> dict[str, Any]:
    host = urlparse(settings.ai_base_url).hostname or "local"
    result: dict[str, Any] = {
        "provider": "local",
        "runtime": settings.ai_runtime,
        "model": settings.ai_model,
        "endpoint_host": host,
        "available": False,
        "model_present": False,
        "gpu_accelerated": None,
        "detail": "Local inference service is not reachable.",
    }

    headers = {"Authorization": f"Bearer {settings.ai_runtime_token}"} if settings.ai_runtime_token else {}
    try:
        with httpx.Client(timeout=3.0, headers=headers) as client:
            if settings.ai_runtime == "ollama":
                tags = client.get(f"{settings.ai_base_url}/api/tags")
                tags.raise_for_status()
                models = tags.json().get("models", [])
                model_names = [str(item.get("name", "")) for item in models if isinstance(item, dict)]
                result["available"] = True
                result["model_present"] = any(_model_matches(settings.ai_model, name) for name in model_names)
                running = client.get(f"{settings.ai_base_url}/api/ps")
                if running.is_success:
                    loaded = running.json().get("models", [])
                    for entry in loaded:
                        if not isinstance(entry, dict):
                            continue
                        name = str(entry.get("name", ""))
                        if _model_matches(settings.ai_model, name):
                            result["gpu_accelerated"] = int(entry.get("size_vram", 0) or 0) > 0
                            break
            else:
                models_response = client.get(f"{settings.ai_base_url}/models")
                models_response.raise_for_status()
                models = models_response.json().get("data", [])
                model_names = [str(item.get("id", "")) for item in models if isinstance(item, dict)]
                result["available"] = True
                result["model_present"] = any(_model_matches(settings.ai_model, name) for name in model_names)

        if result["model_present"]:
            result["detail"] = "Selected local model is available."
        else:
            result["detail"] = "Inference service is running, but the selected model is not installed/served."
    except (httpx.HTTPError, ValueError, TypeError) as error:
        logger.info("[ai] local health check failed (%s)", type(error).__name__)

    return result

import threading
import time

from app.config import settings
from app.errors import ApiError

_lock = threading.Lock()
_hits: dict[str, list[float]] = {}


def _clean(key: str, cutoff: float) -> list[float]:
    values = _hits.get(key, [])
    values = [value for value in values if value > cutoff]
    _hits[key] = values
    return values


def check_rate_limit(
    scope: str, identity: str, limit: int, window_ms: int | None = None
) -> int:
    """Return 0 when allowed, otherwise the number of seconds to wait."""
    window = (window_ms if window_ms is not None else settings.rate_limit_window_ms) / 1000
    now = time.time()
    cutoff = now - window
    key = f"{scope}:{identity}"

    with _lock:
        values = _clean(key, cutoff)
        if len(values) >= limit:
            retry_after = max(1, int(round(window - (now - values[0]))))
            return retry_after
        values.append(now)
        return 0


def enforce_rate_limit(
    scope: str,
    identity: str,
    limit: int,
    message: str,
    window_ms: int | None = None,
) -> None:
    retry_after = check_rate_limit(scope, identity, limit, window_ms)
    if retry_after:
        raise ApiError(
            f"{message} Try again in {retry_after}s.",
            429,
            {"retryAfter": retry_after},
        )


def reset_rate_limits() -> None:
    with _lock:
        _hits.clear()

from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
from jose import JWTError, jwt

from app.config import settings
from app.models import User


def hash_password(password: str) -> str:
    # bcrypt only considers the first 72 bytes of input.
    payload = password.encode("utf-8")[:72]
    return bcrypt.hashpw(payload, bcrypt.gensalt(rounds=10)).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(
            password.encode("utf-8")[:72], password_hash.encode("utf-8")
        )
    except (ValueError, TypeError):
        return False


def session_payload(user: User) -> dict[str, str]:
    return {
        "sub": user.id,
        "email": user.email,
        "name": user.name,
        "role": user.role.value if hasattr(user.role, "value") else str(user.role),
    }


def create_session_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        **session_payload(user),
        "iat": int(now.timestamp()),
        "exp": int(
            (now + timedelta(days=settings.auth_session_days)).timestamp()
        ),
    }
    return jwt.encode(
        payload, settings.auth_secret, algorithm=settings.auth_algorithm
    )


def decode_session_token(token: str | None) -> dict[str, Any] | None:
    if not token:
        return None
    try:
        payload = jwt.decode(
            token,
            settings.auth_secret,
            algorithms=[settings.auth_algorithm],
        )
    except JWTError:
        return None

    if not isinstance(payload.get("sub"), str):
        return None
    if not isinstance(payload.get("email"), str):
        return None
    if payload.get("role") not in ("STUDENT", "ADMIN"):
        return None
    return payload

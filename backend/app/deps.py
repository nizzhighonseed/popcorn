from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.errors import forbidden, unauthorized
from app.models import Role, User
from app.security import decode_session_token

DbSession = Annotated[Session, Depends(get_db)]


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.headers.get("x-real-ip") or (
        request.client.host if request.client else "unknown"
    )


def _token_from_request(request: Request) -> str | None:
    token = request.cookies.get(settings.auth_cookie_name)
    if token:
        return token
    header = request.headers.get("authorization")
    if header and header.lower().startswith("bearer "):
        return header[7:].strip()
    return None


def get_optional_user(request: Request, db: DbSession) -> User | None:
    payload = decode_session_token(_token_from_request(request))
    if not payload:
        return None
    user = db.get(User, payload["sub"])
    if not user:
        return None
    return user


def get_current_user(
    request: Request,
    db: DbSession,
) -> User:
    user = get_optional_user(request, db)
    if not user:
        raise unauthorized()
    return user


def require_admin(
    user: Annotated[User, Depends(get_current_user)],
) -> User:
    if user.role != Role.ADMIN:
        raise forbidden("Admin access required")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]

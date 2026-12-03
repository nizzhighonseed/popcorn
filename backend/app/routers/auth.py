from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import client_ip, get_optional_user
from app.errors import ApiError
from app.models import Role, User
from app.rate_limit import enforce_rate_limit
from app.schemas import AuthMeResponse, AuthResponse, LoginInput, OkResponse, RegisterInput
from app.security import (
    create_session_token,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.auth_cookie_name,
        value=token,
        max_age=settings.auth_session_days * 24 * 60 * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(
    payload: RegisterInput,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> AuthResponse:
    enforce_rate_limit(
        "register",
        client_ip(request),
        settings.rate_limit_auth,
        "Too many attempts.",
    )

    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise ApiError("An account with this email already exists", 409)

    admin_emails = {
        email.strip().lower()
        for email in settings.admin_emails.split(",")
        if email.strip()
    }
    user = User(
        email=payload.email,
        name=payload.name,
        password_hash=hash_password(payload.password),
        role=Role.ADMIN if payload.email in admin_emails else Role.STUDENT,
        department=payload.department or None,
        batch=payload.batch or None,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise ApiError("An account with this email already exists", 409) from error
    db.refresh(user)

    _set_session_cookie(response, create_session_token(user))
    return AuthResponse(user=user)


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginInput,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> AuthResponse:
    enforce_rate_limit(
        "login",
        client_ip(request),
        settings.rate_limit_auth,
        "Too many login attempts.",
    )

    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise ApiError("Incorrect email or password", 401)

    _set_session_cookie(response, create_session_token(user))
    return AuthResponse(user=user)


@router.post("/logout", response_model=OkResponse)
def logout(response: Response) -> OkResponse:
    response.delete_cookie(settings.auth_cookie_name, path="/")
    return OkResponse()


@router.get("/me", response_model=AuthMeResponse)
def me(
    user: Annotated[User | None, Depends(get_optional_user)],
) -> AuthMeResponse:
    return AuthMeResponse(user=user)

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import CurrentUser
from app.errors import ApiError
from app.schemas import (
    AuthResponse,
    ChangePasswordInput,
    OkResponse,
    ProfileUpdateInput,
)
from app.security import hash_password, verify_password

router = APIRouter(prefix="/profile", tags=["profile"])


@router.patch("", response_model=AuthResponse)
def update_profile(
    payload: ProfileUpdateInput,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> AuthResponse:
    user.name = payload.name
    user.department = payload.department or None
    user.batch = payload.batch or None
    user.bio = payload.bio or None
    if payload.preferred_languages is not None:
        user.preferred_languages = [
            language.value if hasattr(language, "value") else str(language)
            for language in payload.preferred_languages
        ]
    db.commit()
    db.refresh(user)
    return AuthResponse(user=user)


@router.post("/password", response_model=OkResponse)
def change_password(
    payload: ChangePasswordInput,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> OkResponse:
    if not verify_password(payload.current_password, user.password_hash):
        raise ApiError("Current password is incorrect", 400)
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return OkResponse()

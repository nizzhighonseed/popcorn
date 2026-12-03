from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import CurrentUser
from app.errors import not_found
from app.models import RecommendationStatus
from app.rate_limit import enforce_rate_limit
from app.schemas import (
    RecommendationPublic,
    RecommendationStatusInput,
    RecommendationsResponse,
    RefreshResponse,
)
from app.services.recommendations import (
    get_recommendations,
    refresh_recommendations,
    set_recommendation_status,
)

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("", response_model=RecommendationsResponse)
def list_recommendations(
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    return get_recommendations(db, user.id)


@router.post("", response_model=RefreshResponse)
def refresh(
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    enforce_rate_limit(
        "plan",
        user.id,
        settings.rate_limit_ai,
        "Please wait before refreshing your plan.",
    )
    created = refresh_recommendations(db, user.id)
    db.commit()
    return {"created": created}


@router.patch("/{recommendation_id}", response_model=RecommendationPublic)
def update_status(
    recommendation_id: str,
    payload: RecommendationStatusInput,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
):
    recommendation = set_recommendation_status(
        db, user.id, recommendation_id, RecommendationStatus(payload.status)
    )
    if not recommendation:
        raise not_found("Recommendation not found")
    db.commit()
    db.refresh(recommendation)
    return recommendation

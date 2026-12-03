from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import CurrentUser
from app.models import Report
from app.rate_limit import enforce_rate_limit
from app.schemas import OkResponse, ReportCreateInput

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("", response_model=OkResponse, status_code=201)
def create_report(
    payload: ReportCreateInput,
    request: Request,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> OkResponse:
    enforce_rate_limit(
        "report",
        user.id,
        settings.rate_limit_auth,
        "Please wait before sending another report.",
    )
    db.add(
        Report(
            reporter_id=user.id,
            target_type=payload.target_type,
            target_id=payload.target_id or None,
            reason=payload.reason,
        )
    )
    db.commit()
    return OkResponse()

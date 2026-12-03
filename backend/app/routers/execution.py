from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import CurrentUser
from app.rate_limit import enforce_rate_limit
from app.schemas import ExecuteResponse, RunInput, SubmitInput
from app.services.execution import execute_code

router = APIRouter(tags=["execution"])


@router.post("/run", response_model=ExecuteResponse)
def run_code(
    payload: RunInput,
    request: Request,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    enforce_rate_limit(
        "run",
        user.id,
        settings.rate_limit_run,
        "You are running code too quickly.",
    )
    return execute_code(
        db,
        user_id=user.id,
        kind="RUN",
        language=payload.language.value,
        source_code=payload.source_code,
        problem_slug=payload.problem_slug,
        custom_input=payload.custom_input,
    )


@router.post("/submit", response_model=ExecuteResponse)
def submit_code(
    payload: SubmitInput,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    enforce_rate_limit(
        "submit",
        user.id,
        settings.rate_limit_submit,
        "You are submitting too quickly.",
    )
    return execute_code(
        db,
        user_id=user.id,
        kind="SUBMIT",
        language=payload.language.value,
        source_code=payload.source_code,
        problem_slug=payload.problem_slug,
    )

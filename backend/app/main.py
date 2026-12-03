import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.errors import ApiError
from app.routers import (
    admin,
    analyze,
    auth,
    catalog,
    execution,
    profile,
    recommendations,
    reports,
    rooms,
    stats,
    submissions,
)
from app.api.jobs import router as jobs_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status,
        content={"error": exc.message, "details": exc.details},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    details = [
        {
            "loc": list(error.get("loc", [])),
            "msg": error.get("msg", "Invalid value"),
            "type": error.get("type", "value_error"),
        }
        for error in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={"error": "Invalid request", "details": details},
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


for router in (
    auth.router,
    profile.router,
    catalog.router,
    execution.router,
    analyze.router,
    submissions.router,
    recommendations.router,
    stats.router,
    reports.router,
    rooms.router,
    admin.router,
):
    app.include_router(router, prefix=settings.api_prefix)

app.include_router(jobs_router)  # Router already has /api/jobs prefix

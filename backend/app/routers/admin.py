from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.db import get_db
from app.ai.health import local_ai_status
from app.deps import AdminUser
from app.errors import ApiError, not_found
from app.models import (
    Problem,
    Report,
    ReportStatus,
    Resource,
    Role,
    Submission,
    SubmissionKind,
    TestCase,
    Topic,
    User,
)
from app.schemas import (
    ProblemAdminDetail,
    AdminProblemSummary,
    AdminUserPublic,
    AdminUserUpdateInput,
    OkResponse,
    ProblemCreateInput,
    ProblemUpdateInput,
    ReportPublic,
    ReportStatusInput,
    ResourceCreateInput,
    ResourcePublic,
    ResourceUpdateInput,
    LocalAIStatus,
    TestCaseInput,
)

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/ai/status", response_model=LocalAIStatus)
def get_local_ai_status(admin: AdminUser) -> dict:
    return local_ai_status()


@router.get("/users", response_model=list[AdminUserPublic])
def list_users(
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
    q: str | None = Query(default=None, max_length=200),
    role: Role | None = None,
    take: int = Query(default=200, ge=1, le=500),
) -> list[AdminUserPublic]:
    submission_counts = (
        select(Submission.user_id, func.count(Submission.id).label("count"))
        .group_by(Submission.user_id)
        .subquery()
    )
    stmt = (
        select(User, func.coalesce(submission_counts.c.count, 0))
        .outerjoin(submission_counts, submission_counts.c.user_id == User.id)
        .order_by(User.created_at.desc())
        .limit(take)
    )
    if role:
        stmt = stmt.where(User.role == role)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.name.ilike(pattern),
                User.email.ilike(pattern),
                User.department.ilike(pattern),
            )
        )

    users: list[AdminUserPublic] = []
    for user, count in db.execute(stmt):
        item = AdminUserPublic.model_validate(user)
        item.submission_count = int(count or 0)
        users.append(item)
    return users


@router.patch("/users/{user_id}", response_model=AdminUserPublic)
def update_user_role(
    user_id: str,
    payload: AdminUserUpdateInput,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> AdminUserPublic:
    user = db.get(User, user_id)
    if not user:
        raise not_found("User not found")
    if payload.role is None:
        raise ApiError("Role is required", 400)
    if user.id == admin.id and payload.role != Role.ADMIN:
        raise ApiError("You cannot remove your own admin role", 400)
    user.role = payload.role
    db.commit()
    db.refresh(user)
    return AdminUserPublic.model_validate(user)


def _problem_summary(problem: Problem, submission_count: int) -> AdminProblemSummary:
    item = AdminProblemSummary.model_validate(problem)
    item.test_case_count = len(problem.test_cases)
    item.submission_count = submission_count
    return item


@router.get("/problems", response_model=list[AdminProblemSummary])
def list_all_problems(
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> list[AdminProblemSummary]:
    problems = list(
        db.scalars(
            select(Problem)
            .options(joinedload(Problem.topic), selectinload(Problem.test_cases))
            .order_by(Problem.created_at.desc())
        ).unique()
    )
    counts = {
        problem_id: count
        for problem_id, count in db.execute(
            select(Submission.problem_id, func.count())
            .where(Submission.problem_id.is_not(None))
            .group_by(Submission.problem_id)
        )
    }
    return [
        _problem_summary(problem, int(counts.get(problem.id, 0)))
        for problem in problems
    ]


@router.get("/problems/{problem_id}", response_model=ProblemAdminDetail)
def get_admin_problem(
    problem_id: str,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Problem:
    problem = db.scalar(
        select(Problem)
        .where(Problem.id == problem_id)
        .options(
            joinedload(Problem.topic),
            selectinload(Problem.test_cases),
        )
    )
    if not problem:
        raise not_found("Problem not found")
    return problem


def _topic_id_for(db: Session, slug: str | None) -> str | None:
    if not slug:
        return None
    topic = db.scalar(select(Topic).where(Topic.slug == slug))
    if not topic:
        raise ApiError("Topic not found", 400)
    return topic.id


def _test_case_rows(tests: list[TestCaseInput]) -> list[TestCase]:
    return [
        TestCase(
            input=test.input,
            expected_output=test.expected_output,
            is_sample=test.is_sample,
            order=index + 1,
            explanation=test.explanation,
        )
        for index, test in enumerate(tests)
    ]


@router.post("/problems", response_model=ProblemAdminDetail, status_code=201)
def create_problem(
    payload: ProblemCreateInput,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Problem:
    existing = db.scalar(select(Problem).where(Problem.slug == payload.slug))
    if existing:
        raise ApiError("A problem with this slug already exists", 409)

    problem = Problem(
        slug=payload.slug,
        title=payload.title,
        statement=payload.statement,
        constraints=payload.constraints,
        difficulty=payload.difficulty,
        topic_id=_topic_id_for(db, payload.topic_slug),
        tags=payload.tags,
        hints=payload.hints,
        starter_code={"PYTHON": payload.starter_python} if payload.starter_python else {},
        time_limit_ms=payload.time_limit_ms,
        memory_limit_mb=payload.memory_limit_mb,
        is_published=payload.is_published,
        created_by_id=admin.id,
        test_cases=_test_case_rows(payload.tests),
    )
    db.add(problem)
    db.commit()
    db.refresh(problem)
    return problem


@router.patch("/problems/{problem_id}", response_model=ProblemAdminDetail)
def update_problem(
    problem_id: str,
    payload: ProblemUpdateInput,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Problem:
    problem = db.scalar(
        select(Problem)
        .where(Problem.id == problem_id)
        .options(selectinload(Problem.test_cases))
    )
    if not problem:
        raise not_found("Problem not found")

    fields = payload.model_dump(exclude_unset=True)
    if "slug" in fields and fields["slug"] != problem.slug:
        existing = db.scalar(select(Problem).where(Problem.slug == fields["slug"]))
        if existing:
            raise ApiError("A problem with this slug already exists", 409)

    if "title" in fields:
        problem.title = fields["title"]
    if "slug" in fields:
        problem.slug = fields["slug"]
    if "statement" in fields:
        problem.statement = fields["statement"]
    if "constraints" in fields:
        problem.constraints = fields["constraints"]
    if "difficulty" in fields:
        problem.difficulty = fields["difficulty"]
    if "tags" in fields:
        problem.tags = fields["tags"]
    if "hints" in fields:
        problem.hints = fields["hints"]
    if "time_limit_ms" in fields:
        problem.time_limit_ms = fields["time_limit_ms"]
    if "memory_limit_mb" in fields:
        problem.memory_limit_mb = fields["memory_limit_mb"]
    if "is_published" in fields:
        problem.is_published = fields["is_published"]
    if "topic_slug" in fields:
        problem.topic_id = _topic_id_for(db, fields["topic_slug"])
    if "starter_python" in fields:
        starter = fields["starter_python"]
        problem.starter_code = {"PYTHON": starter} if starter else {}
    if "tests" in fields and fields["tests"] is not None:
        problem.test_cases = _test_case_rows(payload.tests or [])

    db.commit()
    db.refresh(problem)
    return problem


@router.delete("/problems/{problem_id}", response_model=OkResponse)
def delete_problem(
    problem_id: str,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> OkResponse:
    problem = db.get(Problem, problem_id)
    if not problem:
        raise not_found("Problem not found")
    db.delete(problem)
    db.commit()
    return OkResponse()


@router.get("/resources", response_model=list[ResourcePublic])
def list_all_resources(
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> list[Resource]:
    return list(
        db.scalars(
            select(Resource)
            .options(joinedload(Resource.topic))
            .order_by(Resource.created_at.desc())
        ).unique()
    )


@router.post("/resources", response_model=ResourcePublic, status_code=201)
def create_resource(
    payload: ResourceCreateInput,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Resource:
    resource = Resource(
        title=payload.title,
        type=payload.type,
        url=payload.url,
        provider=payload.provider or None,
        description=payload.description,
        topic_id=_topic_id_for(db, payload.topic_slug),
        difficulty=payload.difficulty,
    )
    db.add(resource)
    db.commit()
    db.refresh(resource)
    return resource


@router.patch("/resources/{resource_id}", response_model=ResourcePublic)
def update_resource(
    resource_id: str,
    payload: ResourceUpdateInput,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Resource:
    resource = db.get(Resource, resource_id)
    if not resource:
        raise not_found("Resource not found")
    fields = payload.model_dump(exclude_unset=True)
    for field in ("title", "type", "url", "provider", "description", "difficulty"):
        if field in fields:
            setattr(resource, field, fields[field])
    if "topic_slug" in fields:
        resource.topic_id = _topic_id_for(db, fields["topic_slug"])
    db.commit()
    db.refresh(resource)
    return resource


@router.delete("/resources/{resource_id}", response_model=OkResponse)
def delete_resource(
    resource_id: str,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> OkResponse:
    resource = db.get(Resource, resource_id)
    if not resource:
        raise not_found("Resource not found")
    db.delete(resource)
    db.commit()
    return OkResponse()


@router.get("/reports", response_model=list[ReportPublic])
def list_reports(
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
    status: ReportStatus | None = None,
    take: int = Query(default=200, ge=1, le=500),
) -> list[Report]:
    stmt = (
        select(Report)
        .options(joinedload(Report.reporter))
        .order_by(Report.created_at.desc())
        .limit(take)
    )
    if status:
        stmt = stmt.where(Report.status == status)
    return list(db.scalars(stmt).unique())


@router.patch("/reports/{report_id}", response_model=ReportPublic)
def update_report(
    report_id: str,
    payload: ReportStatusInput,
    admin: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Report:
    report = db.get(Report, report_id)
    if not report:
        raise not_found("Report not found")
    report.status = payload.status
    db.commit()
    db.refresh(report)
    return report

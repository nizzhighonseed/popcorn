from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def new_id() -> str:
    return uuid.uuid4().hex


def enum_column(enum_type: type[enum.Enum], length: int = 32) -> SAEnum:
    return SAEnum(
        enum_type,
        native_enum=False,
        length=length,
        validate_strings=True,
        values_callable=lambda members: [member.value for member in members],
    )


class Role(str, enum.Enum):
    STUDENT = "STUDENT"
    ADMIN = "ADMIN"


class Difficulty(str, enum.Enum):
    EASY = "EASY"
    MEDIUM = "MEDIUM"
    HARD = "HARD"


class SubmissionKind(str, enum.Enum):
    RUN = "RUN"
    SUBMIT = "SUBMIT"


class JobStatus(str, enum.Enum):
    QUEUED = "QUEUED"
    COMPILING = "COMPILING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    TIMED_OUT = "TIMED_OUT"
    CANCELLED = "CANCELLED"
    ACCEPTED = "ACCEPTED"
    WRONG_ANSWER = "WRONG_ANSWER"
    TIME_LIMIT_EXCEEDED = "TIME_LIMIT_EXCEEDED"
    RUNTIME_ERROR = "RUNTIME_ERROR"
    COMPILATION_ERROR = "COMPILATION_ERROR"
    INTERNAL_ERROR = "INTERNAL_ERROR"
    PARTIAL_SUCCESS = "PARTIAL_SUCCESS"


class Job(str, enum.Enum):
    RUN = "RUN"
    ANALYZE = "ANALYZE"


class JobRecord(Base):
    __tablename__ = "jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    status: Mapped[JobStatus] = mapped_column(
        enum_column(JobStatus), nullable=False, default=JobStatus.QUEUED
    )
    language: Mapped[str] = mapped_column(String(20), nullable=False)
    source_code: Mapped[str] = mapped_column(Text, nullable=False)
    stdin: Mapped[str] = mapped_column(Text, nullable=False, default="")
    problem_id: Mapped[str | None] = mapped_column(
        ForeignKey("problems.id", ondelete="CASCADE"), nullable=True
    )
    custom_input: Mapped[str | None] = mapped_column(Text)
    result_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    verdict: Mapped[str | None] = mapped_column(String(40))
    passed_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    stdout: Mapped[str] = mapped_column(Text, default="", nullable=False)
    stderr: Mapped[str] = mapped_column(Text, default="", nullable=False)
    compile_output: Mapped[str] = mapped_column(Text, default="", nullable=False)
    execution_time_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    memory_kb: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[str | None] = mapped_column(Text)
    # Ownership and lifecycle timestamps
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    running_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    __table_args__ = (Index("ix_jobs_status", "status"), Index("ix_jobs_result_key", "result_key"))  # type: ignore

    # Relationship back to submission
    submission: Mapped["Submission | None"] = relationship(
        back_populates="job", cascade="all, delete-orphan", uselist=False
    )


class Language(str, enum.Enum):
    C = "C"
    CPP = "CPP"
    JAVA = "JAVA"
    PYTHON = "PYTHON"
    JAVASCRIPT = "JAVASCRIPT"
    CSHARP = "CSHARP"


class TopicCategory(str, enum.Enum):
    BASICS = "BASICS"
    SYNTAX = "SYNTAX"
    LOOPS = "LOOPS"
    CONDITIONALS = "CONDITIONALS"
    ARRAYS = "ARRAYS"
    STRINGS = "STRINGS"
    RECURSION = "RECURSION"
    OOP = "OOP"
    DSA = "DSA"
    ALGORITHMS = "ALGORITHMS"
    SEARCHING = "SEARCHING"
    SORTING = "SORTING"
    TREES = "TREES"
    GRAPHS = "GRAPHS"
    DYNAMIC_PROGRAMMING = "DYNAMIC_PROGRAMMING"
    DBMS = "DBMS"
    COMPLEXITY = "COMPLEXITY"
    DEBUGGING = "DEBUGGING"
    MATH = "MATH"


class ResourceType(str, enum.Enum):
    VIDEO = "VIDEO"
    ARTICLE = "ARTICLE"
    NOTES = "NOTES"
    PRACTICE = "PRACTICE"


class RecommendationType(str, enum.Enum):
    TOPIC = "TOPIC"
    RESOURCE = "RESOURCE"
    PROBLEM = "PROBLEM"


class RecommendationStatus(str, enum.Enum):
    SUGGESTED = "SUGGESTED"
    COMPLETED = "COMPLETED"
    DISMISSED = "DISMISSED"


class AnalysisSource(str, enum.Enum):
    AI = "AI"
    HEURISTIC = "HEURISTIC"


class ReportStatus(str, enum.Enum):
    OPEN = "OPEN"
    REVIEWING = "REVIEWING"
    RESOLVED = "RESOLVED"
    DISMISSED = "DISMISSED"


def enum_column(enum_type: type[enum.Enum], length: int = 32) -> SAEnum:
    return SAEnum(
        enum_type,
        native_enum=False,
        length=length,
        validate_strings=True,
        values_callable=lambda members: [member.value for member in members],
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[Role] = mapped_column(
        enum_column(Role), nullable=False, default=Role.STUDENT
    )
    department: Mapped[str | None] = mapped_column(String(120))
    batch: Mapped[str | None] = mapped_column(String(40))
    bio: Mapped[str | None] = mapped_column(String(500))
    avatar_color: Mapped[str] = mapped_column(String(16), default="#3366ff")
    preferred_languages: Mapped[list[str]] = mapped_column(
        ARRAY(String(20)), nullable=False, default=list
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    submissions: Mapped[list[Submission]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    problems_created: Mapped[list[Problem]] = relationship(
        back_populates="created_by", passive_deletes=True
    )
    mistake_patterns: Mapped[list[MistakePattern]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    recommendations: Mapped[list[Recommendation]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    reports_filed: Mapped[list[Report]] = relationship(
        back_populates="reporter", passive_deletes=True
    )

    __table_args__ = (Index("ix_users_role", "role"),)


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[TopicCategory] = mapped_column(
        enum_column(TopicCategory), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    problems: Mapped[list[Problem]] = relationship(back_populates="topic")
    resources: Mapped[list[Resource]] = relationship(back_populates="topic")
    recommendations: Mapped[list[Recommendation]] = relationship(back_populates="topic")


class Problem(Base):
    __tablename__ = "problems"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    statement: Mapped[str] = mapped_column(Text, nullable=False)
    constraints: Mapped[str] = mapped_column(Text, nullable=False, default="")
    difficulty: Mapped[Difficulty] = mapped_column(
        enum_column(Difficulty), nullable=False, default=Difficulty.EASY
    )
    topic_id: Mapped[str | None] = mapped_column(
        ForeignKey("topics.id", ondelete="SET NULL"), nullable=True
    )
    tags: Mapped[list[str]] = mapped_column(
        ARRAY(String(40)), nullable=False, default=list
    )
    hints: Mapped[list[str]] = mapped_column(
        ARRAY(String(1000)), nullable=False, default=list
    )
    starter_code: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    time_limit_ms: Mapped[int] = mapped_column(Integer, default=2000, nullable=False)
    memory_limit_mb: Mapped[int] = mapped_column(Integer, default=256, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_by_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    topic: Mapped[Topic | None] = relationship(back_populates="problems")
    created_by: Mapped[User | None] = relationship(back_populates="problems_created")
    test_cases: Mapped[list[TestCase]] = relationship(
        back_populates="problem",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="TestCase.order",
    )
    submissions: Mapped[list[Submission]] = relationship(
        back_populates="problem", passive_deletes=True
    )
    recommendations: Mapped[list[Recommendation]] = relationship(
        back_populates="problem", passive_deletes=True
    )

    __table_args__ = (
        Index("ix_problems_difficulty", "difficulty"),
        Index("ix_problems_topic_id", "topic_id"),
        Index("ix_problems_is_published", "is_published"),
    )


class TestCase(Base):
    __tablename__ = "test_cases"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    problem_id: Mapped[str] = mapped_column(
        ForeignKey("problems.id", ondelete="CASCADE"), nullable=False
    )
    input: Mapped[str] = mapped_column(Text, nullable=False, default="")
    expected_output: Mapped[str] = mapped_column(Text, nullable=False)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    explanation: Mapped[str | None] = mapped_column(String(1000))

    problem: Mapped[Problem] = relationship(back_populates="test_cases")
    results: Mapped[list[TestResult]] = relationship(
        back_populates="test_case", passive_deletes=True
    )

    __table_args__ = (Index("ix_test_cases_problem_id", "problem_id"),)


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    problem_id: Mapped[str | None] = mapped_column(
        ForeignKey("problems.id", ondelete="SET NULL"), nullable=True
    )
    kind: Mapped[SubmissionKind] = mapped_column(
        enum_column(SubmissionKind), nullable=False, default=SubmissionKind.SUBMIT
    )
    language: Mapped[Language] = mapped_column(enum_column(Language), nullable=False)
    source_code: Mapped[str] = mapped_column(Text, nullable=False)
    custom_input: Mapped[str | None] = mapped_column(Text)
    status: Mapped[JobStatus] = mapped_column(
        enum_column(JobStatus), nullable=False, default=JobStatus.QUEUED
    )
    passed_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    stdout: Mapped[str] = mapped_column(Text, default="", nullable=False)
    stderr: Mapped[str] = mapped_column(Text, default="", nullable=False)
    compile_output: Mapped[str] = mapped_column(Text, default="", nullable=False)
    execution_time_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    memory_kb: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    runner: Mapped[str | None] = mapped_column(String(40))
    error_message: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    job_id: Mapped[str | None] = mapped_column(
        ForeignKey("jobs.id", ondelete="CASCADE"), nullable=True
    )

    user: Mapped[User] = relationship(back_populates="submissions")
    problem: Mapped[Problem | None] = relationship(back_populates="submissions")
    test_results: Mapped[list[TestResult]] = relationship(
        back_populates="submission",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="TestResult.order",
    )
    analysis: Mapped[CodeAnalysis | None] = relationship(
        back_populates="submission",
        cascade="all, delete-orphan",
        passive_deletes=True,
        uselist=False,
    )
    job: Mapped[JobRecord | None] = relationship(
        back_populates="submission", cascade="all", uselist=False
    )

    __table_args__ = (
        Index("ix_submissions_user_id", "user_id"),
        Index("ix_submissions_problem_id", "problem_id"),
        Index("ix_submissions_created_at", "created_at"),
    )


class TestResult(Base):
    __tablename__ = "test_results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    submission_id: Mapped[str] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False
    )
    test_case_id: Mapped[str | None] = mapped_column(
        ForeignKey("test_cases.id", ondelete="SET NULL"), nullable=True
    )
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    passed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    input: Mapped[str | None] = mapped_column(Text)
    expected_output: Mapped[str | None] = mapped_column(Text)
    actual_output: Mapped[str | None] = mapped_column(Text)
    stderr: Mapped[str] = mapped_column(Text, default="", nullable=False)
    execution_time_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    memory_kb: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    submission: Mapped[Submission] = relationship(back_populates="test_results")
    test_case: Mapped[TestCase | None] = relationship(back_populates="results")


class CodeAnalysis(Base):
    __tablename__ = "code_analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    submission_id: Mapped[str] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    issues: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    time_complexity: Mapped[str | None] = mapped_column(String(120))
    space_complexity: Mapped[str | None] = mapped_column(String(120))
    improved_example: Mapped[str | None] = mapped_column(Text)
    source: Mapped[AnalysisSource] = mapped_column(
        enum_column(AnalysisSource), nullable=False, default=AnalysisSource.HEURISTIC
    )
    model: Mapped[str | None] = mapped_column(String(80))
    ai_status: Mapped[str] = mapped_column(String(20), nullable=False, default="unavailable")
    ai_truncated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    submission: Mapped[Submission] = relationship(back_populates="analysis")


class MistakePattern(Base):
    __tablename__ = "mistake_patterns"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    key: Mapped[str] = mapped_column(String(40), nullable=False)
    category: Mapped[TopicCategory] = mapped_column(
        enum_column(TopicCategory), nullable=False
    )
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    user: Mapped[User] = relationship(back_populates="mistake_patterns")

    __table_args__ = (
        UniqueConstraint("user_id", "key", name="uq_mistake_patterns_user_key"),
        Index("ix_mistake_patterns_user_id", "user_id"),
    )


class Resource(Base):
    __tablename__ = "resources"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    type: Mapped[ResourceType] = mapped_column(
        enum_column(ResourceType), nullable=False, default=ResourceType.ARTICLE
    )
    url: Mapped[str] = mapped_column(String(2000), nullable=False)
    provider: Mapped[str | None] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, nullable=False)
    topic_id: Mapped[str | None] = mapped_column(
        ForeignKey("topics.id", ondelete="SET NULL"), nullable=True
    )
    difficulty: Mapped[Difficulty] = mapped_column(
        enum_column(Difficulty), nullable=False, default=Difficulty.EASY
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    topic: Mapped[Topic | None] = relationship(back_populates="resources")
    recommendations: Mapped[list[Recommendation]] = relationship(
        back_populates="resource", passive_deletes=True
    )

    __table_args__ = (Index("ix_resources_topic_id", "topic_id"),)


class Recommendation(Base):
    __tablename__ = "recommendations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[RecommendationType] = mapped_column(
        enum_column(RecommendationType), nullable=False
    )
    status: Mapped[RecommendationStatus] = mapped_column(
        enum_column(RecommendationStatus),
        nullable=False,
        default=RecommendationStatus.SUGGESTED,
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    topic_id: Mapped[str | None] = mapped_column(
        ForeignKey("topics.id", ondelete="SET NULL"), nullable=True
    )
    resource_id: Mapped[str | None] = mapped_column(
        ForeignKey("resources.id", ondelete="SET NULL"), nullable=True
    )
    problem_id: Mapped[str | None] = mapped_column(
        ForeignKey("problems.id", ondelete="SET NULL"), nullable=True
    )
    priority: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user: Mapped[User] = relationship(back_populates="recommendations")
    topic: Mapped[Topic | None] = relationship(back_populates="recommendations")
    resource: Mapped[Resource | None] = relationship(back_populates="recommendations")
    problem: Mapped[Problem | None] = relationship(back_populates="recommendations")

    __table_args__ = (Index("ix_recommendations_user_status", "user_id", "status"),)


class AiCache(Base):
    __tablename__ = "ai_cache"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    payload: Mapped[dict] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    __table_args__ = (Index("ix_ai_cache_expires_at", "expires_at"),)


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    reporter_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    target_type: Mapped[str] = mapped_column(String(40), nullable=False)
    target_id: Mapped[str | None] = mapped_column(String(120))
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[ReportStatus] = mapped_column(
        enum_column(ReportStatus), nullable=False, default=ReportStatus.OPEN
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    reporter: Mapped[User | None] = relationship(back_populates="reports_filed")

    __table_args__ = (Index("ix_reports_status", "status"),)


# Re-export commonly used symbols for Alembic autogenerate.
__all__ = [
    "AiCache",
    "AnalysisSource",
    "CodeAnalysis",
    "Difficulty",
    "Language",
    "MistakePattern",
    "Problem",
    "Recommendation",
    "RecommendationStatus",
    "RecommendationType",
    "Report",
    "ReportStatus",
    "Resource",
    "ResourceType",
    "Role",
    "Submission",
    "SubmissionKind",
    "TestCase",
    "TestResult",
    "Topic",
    "TopicCategory",
    "User",
    "JobStatus",
    "Job",
    "JobRecord",
]

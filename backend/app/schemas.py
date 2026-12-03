from __future__ import annotations

import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models import (
    AnalysisSource,
    Difficulty,
    Language,
    RecommendationStatus,
    RecommendationType,
    ReportStatus,
    ResourceType,
    Role,
    SubmissionKind,
    TopicCategory,
    JobStatus,
)


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class APIModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
        str_strip_whitespace=True,
    )


class StrictAPIModel(APIModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
        str_strip_whitespace=True,
        extra="forbid",
    )


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


# ---------------------------------------------------------------------------
# Users / auth
# ---------------------------------------------------------------------------
class UserPublic(APIModel):
    id: str
    email: str
    name: str
    role: Role
    department: str | None = None
    batch: str | None = None
    bio: str | None = None
    avatar_color: str = "#3366ff"
    preferred_languages: list[str] = Field(default_factory=list)
    created_at: datetime | None = None


class UserSummary(APIModel):
    id: str
    email: str
    name: str
    role: Role


class AuthResponse(APIModel):
    user: UserPublic


class AuthMeResponse(APIModel):
    user: UserPublic | None = None


class OkResponse(APIModel):
    ok: bool = True


class RegisterInput(StrictAPIModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    department: str | None = Field(default=None, max_length=120)
    batch: str | None = Field(default=None, max_length=40)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not EMAIL_RE.match(value):
            raise ValueError("Enter a valid email")
        return value


class LoginInput(StrictAPIModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        return value.strip().lower()


class ProfileUpdateInput(StrictAPIModel):
    name: str = Field(min_length=2, max_length=80)
    department: str | None = Field(default=None, max_length=120)
    batch: str | None = Field(default=None, max_length=40)
    bio: str | None = Field(default=None, max_length=500)
    preferred_languages: list[Language] | None = None

    @field_validator("preferred_languages")
    @classmethod
    def validate_languages(cls, value: list[Language] | None) -> list[Language] | None:
        if value is not None and len(value) > 6:
            raise ValueError("Choose at most 6 languages")
        return value


class ChangePasswordInput(StrictAPIModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


# ---------------------------------------------------------------------------
# Topics / resources / problems
# ---------------------------------------------------------------------------
class TopicPublic(APIModel):
    id: str
    slug: str
    name: str
    description: str
    category: TopicCategory


class ResourcePublic(APIModel):
    id: str
    title: str
    type: ResourceType
    url: str
    provider: str | None = None
    description: str
    difficulty: Difficulty
    topic_id: str | None = None
    topic: TopicPublic | None = None
    created_at: datetime | None = None


class TestCasePublic(APIModel):
    id: str
    order: int
    input: str
    expected_output: str
    is_sample: bool
    explanation: str | None = None


class ProblemSummary(APIModel):
    id: str
    slug: str
    title: str
    statement: str
    constraints: str
    difficulty: Difficulty
    tags: list[str] = Field(default_factory=list)
    hints: list[str] = Field(default_factory=list)
    starter_code: dict = Field(default_factory=dict)
    time_limit_ms: int
    memory_limit_mb: int
    is_published: bool
    created_at: datetime | None = None
    topic: TopicPublic | None = None
    test_cases: list[TestCasePublic] = Field(default_factory=list)
    submission_count: int | None = None


class ProblemAdmin(ProblemSummary):
    created_by_id: str | None = None
    updated_at: datetime | None = None


class TestCaseInput(StrictAPIModel):
    input: str = Field(default="", max_length=10_000)
    expected_output: str = Field(max_length=10_000)
    is_sample: bool = False
    explanation: str | None = Field(default=None, max_length=1000)


class ProblemCreateInput(StrictAPIModel):
    title: str = Field(min_length=3, max_length=160)
    slug: str = Field(min_length=3, max_length=80)
    statement: str = Field(min_length=10, max_length=20_000)
    constraints: str = Field(default="", max_length=5_000)
    difficulty: Difficulty
    topic_slug: str | None = Field(default=None, max_length=80)
    tags: list[str] = Field(default_factory=list, max_length=12)
    hints: list[str] = Field(default_factory=list, max_length=12)
    time_limit_ms: int = Field(default=2000, ge=500, le=15_000)
    memory_limit_mb: int = Field(default=256, ge=64, le=1024)
    is_published: bool = True
    starter_python: str | None = Field(default=None, max_length=20_000)
    tests: list[TestCaseInput] = Field(default_factory=list, alias="testCases")

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, value: str) -> str:
        if not SLUG_RE.match(value):
            raise ValueError("Use lowercase words separated by hyphens")
        return value

    @field_validator("tags")
    @classmethod
    def validate_tags(cls, value: list[str]) -> list[str]:
        if any(len(tag) > 40 for tag in value):
            raise ValueError("Each tag must be 40 characters or fewer")
        return value

    @field_validator("hints")
    @classmethod
    def validate_hints(cls, value: list[str]) -> list[str]:
        if any(len(hint) > 1000 for hint in value):
            raise ValueError("Each hint must be 1000 characters or fewer")
        return value

    @model_validator(mode="after")
    def validate_tests(self) -> "ProblemCreateInput":
        if len(self.tests) < 1 or len(self.tests) > 50:
            raise ValueError("Provide between 1 and 50 test cases")
        return self


class ProblemUpdateInput(StrictAPIModel):
    title: str | None = Field(default=None, min_length=3, max_length=160)
    slug: str | None = Field(default=None, min_length=3, max_length=80)
    statement: str | None = Field(default=None, min_length=10, max_length=20_000)
    constraints: str | None = Field(default=None, max_length=5_000)
    difficulty: Difficulty | None = None
    topic_slug: str | None = Field(default=None, max_length=80)
    tags: list[str] | None = Field(default=None, max_length=12)
    hints: list[str] | None = Field(default=None, max_length=12)
    time_limit_ms: int | None = Field(default=None, ge=500, le=15_000)
    memory_limit_mb: int | None = Field(default=None, ge=64, le=1024)
    is_published: bool | None = None
    starter_python: str | None = Field(default=None, max_length=20_000)
    tests: list[TestCaseInput] | None = Field(default=None, alias="testCases")

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, value: str | None) -> str | None:
        if value is not None and not SLUG_RE.match(value):
            raise ValueError("Use lowercase words separated by hyphens")
        return value

    @model_validator(mode="after")
    def validate_tests(self) -> "ProblemUpdateInput":
        if self.tests is not None and not (1 <= len(self.tests) <= 50):
            raise ValueError("Provide between 1 and 50 test cases")
        return self


class ResourceCreateInput(StrictAPIModel):
    title: str = Field(min_length=3, max_length=160)
    type: ResourceType
    url: str = Field(max_length=2000)
    provider: str | None = Field(default=None, max_length=120)
    description: str = Field(min_length=5, max_length=1000)
    topic_slug: str | None = Field(default=None, max_length=80)
    difficulty: Difficulty = Difficulty.EASY

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        if not re.match(r"^https?://", value):
            raise ValueError("Enter a valid URL")
        return value


class ResourceUpdateInput(StrictAPIModel):
    title: str | None = Field(default=None, min_length=3, max_length=160)
    type: ResourceType | None = None
    url: str | None = Field(default=None, max_length=2000)
    provider: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, min_length=5, max_length=1000)
    topic_slug: str | None = Field(default=None, max_length=80)
    difficulty: Difficulty | None = None


# ---------------------------------------------------------------------------
# Code execution / judging
# ---------------------------------------------------------------------------
class RunInput(StrictAPIModel):
    language: Language
    source_code: str = Field(min_length=1, max_length=200_000)
    problem_slug: str | None = Field(default=None, max_length=120)
    custom_input: str | None = Field(default=None, max_length=20_000)


class SubmitInput(StrictAPIModel):
    language: Language
    source_code: str = Field(min_length=1, max_length=200_000)
    problem_slug: str = Field(min_length=1, max_length=120)
    custom_input: str | None = Field(default=None, max_length=20_000)


class ExplainInput(StrictAPIModel):
    submission_id: str = Field(min_length=1, max_length=120)
    issue_id: str | None = Field(default=None, max_length=120)


class CodeIssueModel(APIModel):
    id: str
    category: TopicCategory
    severity: Literal["error", "warning", "suggestion"]
    title: str
    explanation: str
    how_to_fix: str
    example: str | None = None


class AnalysisModel(APIModel):
    summary: str
    issues: list[CodeIssueModel] = Field(default_factory=list)
    time_complexity: str = "Not determined"
    space_complexity: str = "Not determined"
    improved_example: str | None = None
    source: AnalysisSource
    model: str | None = None
    ai_status: Literal["pending", "ready", "unavailable"] = "unavailable"
    ai_truncated: bool = False


class JudgeTestResultModel(APIModel):
    test_case_id: str
    order: int
    is_sample: bool
    passed: bool
    input: str
    expected_output: str | None = None
    actual_output: str = ""
    stderr: str = ""
    execution_time_ms: int = 0
    memory_kb: int = 0
    hidden: bool = False


class ProblemMini(APIModel):
    slug: str
    title: str
    difficulty: Difficulty


class ExecuteResponse(APIModel):
    id: str
    kind: SubmissionKind
    status: JobStatus
    passed_tests: int
    total_tests: int
    score: int
    execution_time_ms: int
    memory_kb: int
    runner: str
    stdout: str = ""
    stderr: str = ""
    compile_output: str = ""
    error_message: str | None = None
    results: list[JudgeTestResultModel] = Field(default_factory=list)
    analysis: AnalysisModel
    problem: ProblemMini | None = None


class AnalysisStatus(APIModel):
    analysis: AnalysisModel


class ExplainResponse(APIModel):
    explanation: str
    source: Literal["AI", "HEURISTIC"]
    job_id: str | None = None
    ai_status: Literal["pending", "ready", "unavailable"] = "ready"


class LocalAIStatus(APIModel):
    provider: Literal["local"] = "local"
    runtime: Literal["ollama", "vllm"]
    model: str
    endpoint_host: str
    available: bool
    model_present: bool
    gpu_accelerated: bool | None = None
    detail: str


# ---------------------------------------------------------------------------
# Submissions
# ---------------------------------------------------------------------------
class TestResultPublic(APIModel):
    id: str
    order: int
    is_sample: bool
    passed: bool
    input: str | None = None
    expected_output: str | None = None
    actual_output: str | None = None
    stderr: str = ""
    execution_time_ms: int = 0
    memory_kb: int = 0


class SubmissionPublic(APIModel):
    id: str
    kind: SubmissionKind
    language: Language
    source_code: str
    custom_input: str | None = None
    status: JobStatus
    passed_tests: int
    total_tests: int
    score: int
    stdout: str = ""
    stderr: str = ""
    compile_output: str = ""
    execution_time_ms: int = 0
    memory_kb: int = 0
    runner: str | None = None
    error_message: str | None = None
    created_at: datetime
    problem: ProblemMini | None = None
    test_results: list[TestResultPublic] = Field(default_factory=list)
    analysis: AnalysisModel | None = None


class SubmissionListItem(APIModel):
    id: str
    kind: SubmissionKind
    language: Language
    status: JobStatus
    passed_tests: int
    total_tests: int
    score: int
    execution_time_ms: int = 0
    memory_kb: int = 0
    created_at: datetime
    problem: ProblemMini | None = None


# ---------------------------------------------------------------------------
# Recommendations
# ---------------------------------------------------------------------------
class RecommendationResourceMini(APIModel):
    url: str
    type: ResourceType


class RecommendationProblemMini(APIModel):
    slug: str
    difficulty: Difficulty


class RecommendationTopicMini(APIModel):
    slug: str
    category: TopicCategory


class RecommendationPublic(APIModel):
    id: str
    type: RecommendationType
    status: RecommendationStatus
    title: str
    reason: str
    priority: int
    topic_id: str | None = None
    resource_id: str | None = None
    problem_id: str | None = None
    created_at: datetime
    updated_at: datetime
    resource: RecommendationResourceMini | None = None
    problem: RecommendationProblemMini | None = None
    topic: RecommendationTopicMini | None = None


class RecommendationsResponse(APIModel):
    suggested: list[RecommendationPublic] = Field(default_factory=list)
    completed: list[RecommendationPublic] = Field(default_factory=list)
    dismissed: list[RecommendationPublic] = Field(default_factory=list)


class RecommendationStatusInput(StrictAPIModel):
    status: RecommendationStatus


class RefreshResponse(APIModel):
    created: int


# ---------------------------------------------------------------------------
# Stats
# ---------------------------------------------------------------------------
class ActivityPoint(APIModel):
    date: str
    submissions: int
    accepted: int


class RecentSubmission(APIModel):
    id: str
    status: JobStatus
    language: Language
    created_at: datetime
    problem_title: str | None = None
    problem_slug: str | None = None


class TopicPerformance(APIModel):
    topic: str
    attempts: int
    solved: int
    accuracy: int


class WeakTopic(APIModel):
    label: str
    category: TopicCategory
    count: int


class MistakePatternPublic(APIModel):
    id: str
    key: str
    label: str
    category: TopicCategory
    count: int
    last_seen_at: datetime
    resolved_at: datetime | None = None


class LanguageUsage(APIModel):
    language: Language
    count: int


class StudentStats(APIModel):
    total_submissions: int
    accepted_submissions: int
    solved_count: int
    attempted_count: int
    accuracy: int
    language_usage: list[LanguageUsage]
    difficulty_solved: dict[str, int]
    recent_submissions: list[RecentSubmission]
    activity: list[ActivityPoint]
    streak: int
    topic_performance: list[TopicPerformance]
    weak_topics: list[WeakTopic]
    suggested_recommendations: int


class DifficultyBreakdown(APIModel):
    difficulty: str
    submissions: int
    accepted: int


class WeakTopicAggregate(APIModel):
    category: TopicCategory
    label: str
    total: int


class ProblemEngagement(APIModel):
    title: str
    slug: str
    submissions: int
    accepted: int


class AdminStats(APIModel):
    total_students: int
    total_problems: int
    total_submissions: int
    accepted_submissions: int
    class_accuracy: int
    active_users_last_7_days: int
    activity: list[ActivityPoint]
    difficulty_breakdown: list[DifficultyBreakdown]
    top_weak_topics: list[WeakTopicAggregate]
    problem_engagement: list[ProblemEngagement]


# ---------------------------------------------------------------------------
# Reports / admin users
# ---------------------------------------------------------------------------
class ReportCreateInput(StrictAPIModel):
    target_type: Literal["PROBLEM", "SUBMISSION", "USER"]
    target_id: str | None = Field(default=None, max_length=120)
    reason: str = Field(min_length=5, max_length=1000)


class ReportPublic(APIModel):
    id: str
    target_type: str
    target_id: str | None = None
    reason: str
    status: ReportStatus
    created_at: datetime
    updated_at: datetime
    reporter: UserSummary | None = None


class ReportStatusInput(StrictAPIModel):
    status: ReportStatus


class AdminUserUpdateInput(StrictAPIModel):
    role: Role | None = None


class AdminUserPublic(UserPublic):
    submission_count: int | None = None
    solved_count: int | None = None


class AdminProblemSummary(APIModel):
    id: str
    slug: str
    title: str
    difficulty: Difficulty
    is_published: bool
    created_at: datetime
    topic: TopicPublic | None = None
    test_case_count: int = 0
    submission_count: int = 0


class ProblemAdminDetail(ProblemSummary):
    created_by_id: str | None = None
    updated_at: datetime | None = None

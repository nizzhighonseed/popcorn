from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.config import settings
from app.ai.heuristic import AnalyzeInput
from app.ai.queue import enqueue_analysis
from app.ai.service import analyze_code
from app.errors import ApiError
from app.judge import JudgeTest, judge, run_single
from app.models import (
    AnalysisSource,
    CodeAnalysis,
    Language,
    Problem,
    Submission,
    SubmissionKind,
    TestResult,
    Verdict,
)
from app.services.mistakes import record_mistakes
from app.services.recommendations import refresh_recommendations
from app.services.runner import RunRequest, get_execution_provider

MAX_SOURCE_LENGTH = 200_000
MAX_INPUT_LENGTH = 20_000
MAX_TESTS = 50


def execute_code(
    db: Session,
    *,
    user_id: str,
    kind: str,
    language: str,
    source_code: str,
    problem_slug: str | None = None,
    custom_input: str | None = None,
) -> dict:
    source_code = (source_code or "").replace("\u0000", "")
    if not source_code.strip():
        raise ApiError("Write some code before running it", 400)
    if len(source_code) > MAX_SOURCE_LENGTH:
        raise ApiError(
            f"Code is too long (max {MAX_SOURCE_LENGTH:,} characters)", 413
        )
    if len(custom_input or "") > MAX_INPUT_LENGTH:
        raise ApiError("Custom input is too long", 413)

    try:
        language_enum = Language(language)
    except ValueError as error:
        raise ApiError("Unsupported language", 400) from error

    problem: Problem | None = None
    if problem_slug:
        problem = db.scalar(
            select(Problem)
            .where(Problem.slug == problem_slug)
            .options(
                selectinload(Problem.test_cases),
                joinedload(Problem.topic),
            )
        )
        if not problem:
            raise ApiError("Problem not found", 404)
        if not problem.is_published:
            raise ApiError("This problem is not available", 403)

    provider = get_execution_provider()
    time_limit = problem.time_limit_ms if problem else 2000
    memory_limit = problem.memory_limit_mb if problem else 256
    stripped_input = (custom_input or "").strip()
    base_request = RunRequest(
        language=language_enum.value,
        source_code=source_code,
        stdin="",
        time_limit_ms=time_limit,
        memory_limit_mb=memory_limit,
    )

    last_run = None
    if kind == "SUBMIT":
        if not problem:
            raise ApiError("Submissions must be attached to a problem", 400)
        tests = [
            JudgeTest(
                id=test.id,
                order=test.order,
                input=test.input,
                expected_output=test.expected_output,
                is_sample=test.is_sample,
            )
            for test in problem.test_cases[:MAX_TESTS]
        ]
        if not tests:
            raise ApiError(
                "This problem has no test cases yet. Please contact an admin.", 409
            )
        summary, last_run = judge(provider, base_request, tests)
    elif problem and not stripped_input:
        samples = [
            JudgeTest(
                id=test.id,
                order=test.order,
                input=test.input,
                expected_output=test.expected_output,
                is_sample=True,
            )
            for test in problem.test_cases
            if test.is_sample
        ][:MAX_TESTS]
        if samples:
            summary, last_run = judge(provider, base_request, samples)
        else:
            summary, last_run = run_single(provider, base_request, "")
    else:
        summary, last_run = run_single(
            provider, base_request, custom_input if custom_input is not None else ""
        )

    submission = Submission(
        user_id=user_id,
        problem_id=problem.id if problem else None,
        kind=SubmissionKind(kind),
        language=language_enum,
        source_code=source_code,
        custom_input=custom_input,
        status=Verdict(summary["verdict"]),
        passed_tests=summary["passed_tests"],
        total_tests=summary["total_tests"],
        score=summary["score"],
        stdout=last_run.stdout if last_run else "",
        stderr=last_run.stderr if last_run else "",
        compile_output=last_run.compile_output if last_run else "",
        execution_time_ms=last_run.execution_time_ms if last_run else 0,
        memory_kb=last_run.memory_kb if last_run else 0,
        runner=(last_run.runner if last_run else provider.name),
        error_message=last_run.error_message if last_run else None,
    )
    db.add(submission)
    db.flush()

    for result in summary["results"]:
        custom = result["test_case_id"] == "custom"
        db.add(
            TestResult(
                submission_id=submission.id,
                test_case_id=None if custom else result["test_case_id"],
                order=result["order"],
                is_sample=result["is_sample"],
                passed=result["passed"],
                input=result["input"] if result["is_sample"] else None,
                expected_output=(
                    result.get("expected_output") if result["is_sample"] else None
                ),
                actual_output=(
                    result["actual_output"] if result["is_sample"] else None
                ),
                stderr=result["stderr"],
                execution_time_ms=result["execution_time_ms"],
                memory_kb=result["memory_kb"],
            )
        )

    analysis_input = AnalyzeInput(
        language=language_enum.value,
        source_code=source_code,
        verdict=summary["verdict"],
        compile_output=last_run.compile_output if last_run else None,
        stderr=last_run.stderr if last_run else None,
        stdout=last_run.stdout if last_run else None,
        problem_title=problem.title if problem else None,
        problem_topic=problem.topic.category.value if problem and problem.topic else None,
        failed_test_count=summary["total_tests"] - summary["passed_tests"],
        total_test_count=summary["total_tests"],
    )
    analysis = analyze_code(analysis_input)
    initial_ai_status = "pending" if settings.ai_provider == "local" else "unavailable"
    analysis["ai_status"] = initial_ai_status
    analysis["ai_truncated"] = len(source_code) > settings.ai_max_code_characters

    stored_analysis = CodeAnalysis(
        submission_id=submission.id,
        summary=analysis["summary"],
        issues=analysis["issues"],
        time_complexity=analysis.get("time_complexity"),
        space_complexity=analysis.get("space_complexity"),
        improved_example=analysis.get("improved_example"),
        source=AnalysisSource(analysis.get("source", "HEURISTIC")),
        model=analysis.get("model"),
        ai_status=initial_ai_status,
        ai_truncated=analysis["ai_truncated"],
    )
    db.add(stored_analysis)
    try:
        db.flush()
    except Exception:
        db.rollback()
        raise

    if kind == "SUBMIT":
        try:
            with db.begin_nested():
                record_mistakes(
                    db,
                    user_id,
                    analysis,
                    summary["verdict"],
                    problem.topic.category.value if problem and problem.topic else None,
                )
                refresh_recommendations(db, user_id)
        except Exception:
            # Learning-profile updates are best-effort and must not lose the
            # submission that was just judged.
            pass

    db.commit()
    if initial_ai_status == "pending":
        if enqueue_analysis(submission.id, analysis_input):
            stored_analysis.ai_status = "pending"
        else:
            stored_analysis.ai_status = "unavailable"
            analysis["ai_status"] = "unavailable"
            db.commit()

    masked_results = []
    for result in summary["results"]:
        hidden = not result["is_sample"]
        masked_results.append(
            {
                "test_case_id": result["test_case_id"],
                "order": result["order"],
                "is_sample": result["is_sample"],
                "passed": result["passed"],
                "input": "[hidden test]" if hidden else result["input"],
                "expected_output": (
                    None if hidden else result.get("expected_output")
                ),
                "actual_output": (
                    ("[matched expected output]" if result["passed"] else "[hidden]")
                    if hidden
                    else result["actual_output"]
                ),
                "stderr": result["stderr"],
                "execution_time_ms": result["execution_time_ms"],
                "memory_kb": result["memory_kb"],
                "hidden": hidden,
            }
        )

    return {
        "id": submission.id,
        "kind": kind,
        "status": summary["verdict"],
        "passed_tests": summary["passed_tests"],
        "total_tests": summary["total_tests"],
        "score": summary["score"],
        "execution_time_ms": last_run.execution_time_ms if last_run else 0,
        "memory_kb": last_run.memory_kb if last_run else 0,
        "runner": last_run.runner if last_run else provider.name,
        "stdout": last_run.stdout if last_run else "",
        "stderr": last_run.stderr if last_run else "",
        "compile_output": last_run.compile_output if last_run else "",
        "error_message": last_run.error_message if last_run else None,
        "results": masked_results,
        "analysis": analysis,
        "problem": (
            {
                "slug": problem.slug,
                "title": problem.title,
                "difficulty": problem.difficulty,
            }
            if problem
            else None
        ),
    }

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.normalize import outputs_match
from app.services.runner import ExecutionProvider, RunRequest, RunResult

FAILURE_PRIORITY = [
    "COMPILATION_ERROR",
    "INTERNAL_ERROR",
    "TIME_LIMIT_EXCEEDED",
    "RUNTIME_ERROR",
    "WRONG_ANSWER",
]


@dataclass
class JudgeTest:
    id: str
    order: int
    input: str
    expected_output: str
    is_sample: bool


def worst_verdict(verdicts: list[str]) -> str:
    for candidate in FAILURE_PRIORITY:
        if candidate in verdicts:
            return candidate
    return "WRONG_ANSWER"


def judge(
    provider: ExecutionProvider,
    request: RunRequest,
    tests: list[JudgeTest],
    fail_fast: bool = False,
) -> tuple[dict[str, Any], RunResult | None]:
    if not tests:
        return (
            {
                "verdict": "INTERNAL_ERROR",
                "passed_tests": 0,
                "total_tests": 0,
                "score": 0,
                "results": [],
            },
            None,
        )

    results: list[dict[str, Any]] = []
    verdicts: list[str] = []
    last_run: RunResult | None = None
    aborted = False

    for test in tests:
        if aborted:
            results.append(
                {
                    "test_case_id": test.id,
                    "order": test.order,
                    "is_sample": test.is_sample,
                    "passed": False,
                    "input": test.input,
                    "expected_output": test.expected_output if test.is_sample else None,
                    "actual_output": "",
                    "stderr": (
                        (last_run.compile_output or last_run.error_message or "")
                        if last_run
                        else ""
                    ),
                    "execution_time_ms": 0,
                    "memory_kb": 0,
                }
            )
            continue

        run = provider.run(
            RunRequest(
                language=request.language,
                source_code=request.source_code,
                stdin=test.input,
                time_limit_ms=request.time_limit_ms,
                memory_limit_mb=request.memory_limit_mb,
            )
        )
        last_run = run
        verdicts.append(run.verdict)

        passed = run.verdict == "ACCEPTED" and outputs_match(
            run.stdout, test.expected_output
        )

        results.append(
            {
                "test_case_id": test.id,
                "order": test.order,
                "is_sample": test.is_sample,
                "passed": passed,
                "input": test.input,
                "expected_output": test.expected_output if test.is_sample else None,
                "actual_output": run.stdout,
                "stderr": run.stderr or run.compile_output or run.error_message or "",
                "execution_time_ms": run.execution_time_ms,
                "memory_kb": run.memory_kb,
            }
        )

        if run.verdict in {"COMPILATION_ERROR", "INTERNAL_ERROR"}:
            aborted = True
        if fail_fast and not passed:
            aborted = True

    total_tests = len(tests)
    passed_tests = sum(1 for result in results if result["passed"])
    score = round((passed_tests / total_tests) * 100) if total_tests else 0

    if passed_tests == total_tests:
        verdict = "ACCEPTED"
    elif passed_tests > 0:
        verdict = "PARTIAL_SUCCESS"
    else:
        verdict = worst_verdict(verdicts)

    return (
        {
            "verdict": verdict,
            "passed_tests": passed_tests,
            "total_tests": total_tests,
            "score": score,
            "results": results,
        },
        last_run,
    )


def run_single(
    provider: ExecutionProvider, request: RunRequest, stdin: str
) -> tuple[dict[str, Any], RunResult]:
    run = provider.run(
        RunRequest(
            language=request.language,
            source_code=request.source_code,
            stdin=stdin,
            time_limit_ms=request.time_limit_ms,
            memory_limit_mb=request.memory_limit_mb,
        )
    )
    passed = run.verdict == "ACCEPTED"
    result = {
        "test_case_id": "custom",
        "order": 0,
        "is_sample": True,
        "passed": passed,
        "input": stdin,
        "expected_output": None,
        "actual_output": run.stdout,
        "stderr": run.stderr or run.compile_output or run.error_message or "",
        "execution_time_ms": run.execution_time_ms,
        "memory_kb": run.memory_kb,
    }
    summary = {
        "verdict": run.verdict,
        "passed_tests": 1 if passed else 0,
        "total_tests": 1,
        "score": 100 if passed else 0,
        "results": [result],
    }
    return summary, run

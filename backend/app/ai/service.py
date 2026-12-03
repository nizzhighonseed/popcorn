from __future__ import annotations

from typing import Any

from app.ai.heuristic import AnalyzeInput, heuristic_analyze


def analyze_code(data: AnalyzeInput) -> dict[str, Any]:
    """Fast deterministic fallback; local-model work is queued separately."""
    return heuristic_analyze(data)


def heuristic_explain(issue: dict[str, Any] | None) -> str:
    if not issue:
        return (
            "This feedback highlights a useful next step. Try changing one thing at a time, "
            "then run your code again. Small experiments make bugs easier to understand."
        )
    example = f" For example, try something like: {issue['example']}" if issue.get("example") else ""
    return " ".join(
        part
        for part in [
            f"In simple terms: {issue.get('explanation', '')}",
            f"A practical next step is: {issue.get('how_to_fix', '')}",
            example,
            "Make one change, run the code again, and see what improved.",
        ]
        if part
    )


def explain_feedback(
    analysis: dict[str, Any], issue_id: str | None = None
) -> dict[str, str]:
    issues = analysis.get("issues") or []
    issue = next((item for item in issues if item.get("id") == issue_id), None) if issue_id else None
    if issue is None and issues:
        issue = issues[0]
    return {"explanation": heuristic_explain(issue), "source": "HEURISTIC"}

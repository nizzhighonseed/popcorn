from __future__ import annotations

import json
import logging
import re
from typing import Any, Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field

from app.ai.heuristic import AnalyzeInput
from app.config import settings

logger = logging.getLogger(__name__)

TOPIC_KEYS = [
    "BASICS",
    "SYNTAX",
    "LOOPS",
    "CONDITIONALS",
    "ARRAYS",
    "STRINGS",
    "RECURSION",
    "OOP",
    "DSA",
    "ALGORITHMS",
    "SEARCHING",
    "SORTING",
    "TREES",
    "GRAPHS",
    "DYNAMIC_PROGRAMMING",
    "DBMS",
    "COMPLEXITY",
    "DEBUGGING",
    "MATH",
]


def to_topic_key(value: Any) -> str:
    if isinstance(value, str):
        normalized = re.sub(r"[\s-]", "_", value.strip().upper())
        if normalized in TOPIC_KEYS:
            return normalized
    return "DEBUGGING"


class LLMIssue(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str | None = None
    category: str | None = None
    severity: Literal["error", "warning", "suggestion"] = "warning"
    title: str = Field(min_length=1, max_length=160)
    explanation: str = Field(min_length=1, max_length=1200)
    how_to_fix: str = Field(min_length=1, max_length=1200, alias="howToFix")
    example: str | None = Field(default=None, max_length=1200)


class LLMAnalysis(BaseModel):
    summary: str = Field(min_length=1, max_length=1200)
    issues: list[LLMIssue] = Field(default_factory=list, max_length=12)
    time_complexity: str = Field(default="Not determined", max_length=120, alias="timeComplexity")
    space_complexity: str = Field(default="Not determined", max_length=120, alias="spaceComplexity")
    improved_example: str | None = Field(default=None, max_length=2000, alias="improvedExample")

    model_config = ConfigDict(populate_by_name=True)


def extract_json(text: str) -> Any | None:
    cleaned = re.sub(r"```json", "```", text, flags=re.I).strip()
    fenced = re.search(r"```([\s\S]*?)```", cleaned)
    candidate = fenced.group(1) if fenced else cleaned
    start = candidate.find("{")
    end = candidate.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        return json.loads(candidate[start : end + 1])
    except json.JSONDecodeError:
        return None


def chat(messages: list[dict[str, str]], *, json_mode: bool = False, max_tokens: int | None = None) -> str | None:
    base_url = settings.ai_base_url.rstrip("/")
    endpoint = (
        f"{base_url}/chat/completions"
        if base_url.endswith("/v1")
        else f"{base_url}/v1/chat/completions"
    )
    body: dict[str, Any] = {
        "model": settings.ai_model,
        "messages": messages,
        "temperature": 0.2,
        "max_tokens": max_tokens or settings.ai_max_response_tokens,
        "stream": False,
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}

    headers = {"Content-Type": "application/json"}
    if settings.ai_runtime_token:
        headers["Authorization"] = f"Bearer {settings.ai_runtime_token}"

    try:
        with httpx.Client(timeout=settings.ai_request_timeout_seconds) as client:
            response = client.post(endpoint, headers=headers, json=body)
        if response.status_code >= 400:
            logger.warning("[ai] local inference returned status %s", response.status_code)
            return None
        data = response.json()
        content = (
            data.get("choices", [{}])[0].get("message", {}).get("content") or ""
        ).strip()
        return content[:12_000] or None
    except (httpx.HTTPError, ValueError, KeyError, IndexError) as error:
        logger.warning("[ai] local inference request failed (%s)", type(error).__name__)
        return None


def build_analysis_prompt(data: AnalyzeInput) -> list[dict[str, str]]:
    max_code = settings.ai_max_code_characters
    code = data.source_code[:max_code]
    truncated = len(data.source_code) > max_code
    context = {
        "language": data.language,
        "verdict": data.verdict,
        "problemTitle": data.problem_title,
        "problemTopic": data.problem_topic,
        "failedTests": data.failed_test_count or None,
        "totalTests": data.total_test_count or None,
        "compileOutput": (data.compile_output or "")[:1200] or None,
        "stderr": (data.stderr or "")[:1200] or None,
        "codeTruncated": truncated,
    }
    return [
        {
            "role": "system",
            "content": (
                "You are a patient programming tutor for college students in a campus "
                "learning platform. You explain mistakes in beginner-friendly language, "
                "in a supportive and educational tone. Never be judgmental. Do not "
                "simply rewrite the student's whole solution; guide them. Respond with "
                "STRICT JSON only, no markdown, matching this shape: "
                '{"summary": string, "issues": [{"category": one of '
                + json.dumps(TOPIC_KEYS)
                + ', "severity": "error"|"warning"|"suggestion", "title": string, '
                '"explanation": string, "howToFix": string, "example"?: string}], '
                '"timeComplexity": string, "spaceComplexity": string, '
                '"improvedExample"?: string}. Focus on what actually happened for this '
                "verdict. Keep each explanation 1-3 sentences. Return at most 6 issues, "
                "most important first."
            ),
        },
        {
            "role": "user",
            "content": (
                "Analyze this submission and return JSON.\n\nContext:\n"
                + json.dumps(context, indent=2)
                + "\n\nStudent code:\n```\n"
                + code
                + "\n```"
                + (
                    "\n\nNotice: the submitted code exceeded the local review limit and was truncated for this suggestion."
                    if truncated
                    else ""
                )
            ),
        },
    ]


def llm_analyze(data: AnalyzeInput) -> dict[str, Any] | None:
    raw = chat(build_analysis_prompt(data), json_mode=True)
    if not raw:
        return None
    parsed = extract_json(raw)
    if parsed is None:
        return None
    try:
        result = LLMAnalysis.model_validate(parsed)
    except Exception:
        logger.warning("[ai] LLM response failed validation")
        return None

    issues = []
    for index, issue in enumerate(result.issues):
        issues.append(
            {
                "id": issue.id or f"ai.{index}",
                "category": to_topic_key(issue.category),
                "severity": issue.severity,
                "title": issue.title,
                "explanation": issue.explanation,
                "how_to_fix": issue.how_to_fix,
                "example": issue.example,
            }
        )

    return {
        "summary": result.summary,
        "issues": issues,
        "time_complexity": result.time_complexity,
        "space_complexity": result.space_complexity,
        "improved_example": result.improved_example,
        "source": "AI",
        "model": settings.ai_model,
    }


def llm_explain_issue(params: dict[str, str | None]) -> str | None:
    return chat(
        [
            {
                "role": "system",
                "content": (
                    "You are a friendly programming mentor. Explain the given feedback "
                    "even more simply, using a short everyday analogy when helpful. Use "
                    "plain language a first-year student understands. 3-5 short "
                    "sentences. No markdown headings, no code rewrite."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Language: {params.get('language')}\n"
                    f"JobStatus: {params.get('verdict')}\n"
                    f"Issue: {params.get('issue_title')}\n"
                    f"What happened: {params.get('explanation')}\n"
                    f"How to fix: {params.get('how_to_fix')}\n"
                    f"{('Example: ' + params['example']) if params.get('example') else ''}"
                ),
            },
        ],
        max_tokens=400,
    )

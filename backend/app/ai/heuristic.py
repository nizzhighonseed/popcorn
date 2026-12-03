from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any


@dataclass
class AnalyzeInput:
    language: str
    source_code: str
    verdict: str
    compile_output: str | None = None
    stderr: str | None = None
    stdout: str | None = None
    problem_title: str | None = None
    problem_topic: str | None = None
    failed_test_count: int = 0
    total_test_count: int = 0


STATIC_LANGS = {"C", "CPP", "JAVA", "CSHARP"}


def add_draft(drafts: list[dict[str, Any]], draft: dict[str, Any]) -> None:
    if any(item["id"] == draft["id"] for item in drafts):
        return
    drafts.append(draft)


def excerpt(text: str | None, max_length: int = 280) -> str:
    if not text:
        return ""
    clean = text.strip()
    if len(clean) <= max_length:
        return clean
    return f"{clean[:max_length]}..."


def count_char(code: str, char: str) -> int:
    return code.count(char)


def estimate_loop_depth(code: str, language: str) -> int:
    lines = code.split("\n")
    max_depth = 0

    if language == "PYTHON":
        stack: list[int] = []
        for raw in lines:
            stripped = raw.strip()
            if not stripped or stripped.startswith("#"):
                continue
            indent = len(raw) - len(raw.lstrip())
            is_loop = bool(re.match(r"^(for|while)\b", stripped))
            while stack and indent <= stack[-1]:
                stack.pop()
            if is_loop:
                stack.append(indent)
                max_depth = max(max_depth, len(stack))
        return max_depth

    brace = 0
    loop_braces: list[int] = []
    for line in lines:
        is_loop = bool(re.search(r"\b(for|while)\s*\(", line))
        if is_loop:
            loop_braces.append(brace)
            max_depth = max(max_depth, len(loop_braces))
        for char in line:
            if char == "{":
                brace += 1
            elif char == "}":
                brace -= 1
        while loop_braces and brace <= loop_braces[-1]:
            loop_braces.pop()
    return max_depth


def detect_recursion(code: str) -> bool:
    definition = re.compile(
        r"(?:def\s+|function\s+|(?:public|private|protected|static|void|int|double|float|long|bool|boolean|string|String|char)\s+)"
        r"([A-Za-z_]\w*)\s*\("
    )
    names: set[str] = set()
    for match in definition.finditer(code):
        name = match.group(1)
        if name not in {"if", "for", "while", "switch", "catch", "main", "Main"}:
            names.add(name)
    for name in names:
        occurrences = re.findall(rf"\b{re.escape(name)}\s*\(", code)
        if len(occurrences) >= 2:
            return True
    return False


def detect_duplicated_blocks(code: str) -> bool:
    lines = [
        line.strip()
        for line in code.split("\n")
        if len(line.strip()) > 3
        and not line.strip().startswith("//")
        and not line.strip().startswith("#")
    ]
    if len(lines) < 8:
        return False
    seen: dict[str, int] = {}
    for index in range(len(lines) - 2):
        key = "|".join(lines[index : index + 3])
        count = seen.get(key, 0) + 1
        seen[key] = count
        if count >= 2:
            return True
    return False


def complexity_from_depth(depth: int) -> str:
    if depth >= 4:
        return "O(n^4) or worse (deeply nested loops)"
    if depth == 3:
        return "O(n^3)"
    if depth == 2:
        return "O(n^2)"
    if depth == 1:
        return "O(n)"
    return "O(1)"


def heuristic_analyze(data: AnalyzeInput) -> dict[str, Any]:
    language = data.language
    code = data.source_code or ""
    drafts: list[dict[str, Any]] = []
    lower = code.lower()
    static_lang = language in STATIC_LANGS

    # ---- Syntax-level checks -------------------------------------------------
    braces = count_char(code, "{") - count_char(code, "}")
    parens = count_char(code, "(") - count_char(code, ")")
    if braces != 0 or parens != 0:
        add_draft(
            drafts,
            {
                "id": "syntax.brackets",
                "category": "SYNTAX",
                "severity": "error",
                "title": "Unbalanced brackets or parentheses",
                "how_to_fix": (
                    "Count the opening and closing pairs, and use your editor's bracket "
                    "matching. Most bracket errors come from a missing closing brace at "
                    "the end of a block."
                ),
                "explanation": (
                    "Your code has a mismatched number of curly braces `{}` or "
                    "parentheses `()`. The compiler cannot understand where a block "
                    "starts or ends, which usually causes a cascade of confusing errors."
                ),
            },
        )

    if language == "PYTHON" and re.search(r"(?m)^(?=.*\n\t)(?=.*\n    )", code):
        add_draft(
            drafts,
            {
                "id": "syntax.mixed-indentation",
                "category": "SYNTAX",
                "severity": "warning",
                "title": "Mixed tabs and spaces",
                "how_to_fix": (
                    "Use only spaces (4 per level) or configure your editor to convert "
                    "tabs to spaces."
                ),
                "explanation": (
                    "Python is strict about indentation. Mixing tabs and spaces can raise "
                    "`IndentationError` or silently change which block a line belongs to."
                ),
            },
        )

    if language == "PYTHON" and re.search(r"(?m)^\s*print\s+[^(\n]", code):
        add_draft(
            drafts,
            {
                "id": "syntax.python2-print",
                "category": "SYNTAX",
                "severity": "error",
                "title": "`print` used like Python 2",
                "how_to_fix": "Call print as a function: `print(value)`.",
                "explanation": (
                    "In Python 3 `print` is a function, so it needs parentheses. "
                    "Without them you get a `SyntaxError`."
                ),
                "example": "print(answer)",
            },
        )

    if language == "JAVA":
        public_class = re.search(r"public\s+(?:final\s+)?class\s+(\w+)", code)
        if public_class and public_class.group(1) != "Main":
            add_draft(
                drafts,
                {
                    "id": "java.class-name",
                    "category": "SYNTAX",
                    "severity": "error",
                    "title": f"Public class should be named Main, not {public_class.group(1)}",
                    "how_to_fix": "Rename the public class to `Main` (the runner compiles `Main.java`).",
                    "explanation": (
                        "Java requires a public class name to match its file name. The "
                        "runner saves your file as `Main.java`, so the public class must "
                        "be `Main`."
                    ),
                    "example": "public class Main { ... }",
                },
            )
        if re.search(r"\bScanner\b", code) and not re.search(
            r"import\s+java\.util(\.[*]|\.Scanner)\s*;", code
        ):
            add_draft(
                drafts,
                {
                    "id": "java.import-scanner",
                    "category": "SYNTAX",
                    "severity": "warning",
                    "title": "Missing `java.util` import for Scanner",
                    "how_to_fix": "Add `import java.util.*;` at the top of the file.",
                    "explanation": (
                        "You used `Scanner` but did not import it, so the compiler "
                        "cannot find the class."
                    ),
                    "example": "import java.util.*;",
                },
            )

    if language in {"C", "CPP"} and re.search(r"\b(printf|scanf)\b", code):
        has_stdio = bool(
            re.search(r"#include\s*<(stdio\.h|cstdio)>", code)
            or re.search(r"#include\s*<bits/stdc\+\+\.h>", code)
        )
        if not has_stdio:
            add_draft(
                drafts,
                {
                    "id": "c.missing-stdio",
                    "category": "SYNTAX",
                    "severity": "error",
                    "title": "Missing `<stdio.h>` include",
                    "how_to_fix": (
                        "Add `#include <stdio.h>` at the top (or "
                        "`#include <bits/stdc++.h>` for C++)."
                    ),
                    "explanation": (
                        "`printf`/`scanf` are declared in `<stdio.h>`. Without the "
                        "include the compiler warns or fails to find them."
                    ),
                    "example": "#include <stdio.h>",
                },
            )

    if language == "CPP" and re.search(r"\b(cout|cin|endl)\b", code):
        has_io = bool(re.search(r"#include\s*<(iostream|bits/stdc\+\+\.h)>", code))
        if not has_io:
            add_draft(
                drafts,
                {
                    "id": "cpp.missing-iostream",
                    "category": "SYNTAX",
                    "severity": "error",
                    "title": "Missing `<iostream>` include",
                    "how_to_fix": "Add `#include <iostream>` (or `#include <bits/stdc++.h>`).",
                    "explanation": (
                        "`cin`, `cout`, and `endl` live in `<iostream>` and the `std` "
                        "namespace."
                    ),
                    "example": "#include <iostream>\nusing namespace std;",
                },
            )

    if (
        language == "CSHARP"
        and re.search(r"\bConsole\.", code)
        and not re.search(r"using\s+System\s*;", code)
    ):
        add_draft(
            drafts,
            {
                "id": "csharp.using-system",
                "category": "SYNTAX",
                "severity": "warning",
                "title": "Missing `using System;`",
                "how_to_fix": "Add `using System;` at the top of the file.",
                "explanation": "`Console` is part of the `System` namespace.",
                "example": "using System;",
            },
        )

    # ---- Logic / correctness checks -----------------------------------------
    if re.search(r"\b(if|while)\s*\([^=!<>]*[^=!<>]=[^=][^)]*\)", code):
        add_draft(
            drafts,
            {
                "id": "logic.assignment-in-condition",
                "category": "CONDITIONALS",
                "severity": "warning",
                "title": "Assignment (`=`) inside a condition",
                "how_to_fix": "Use `==` to compare values; use `=` only to assign.",
                "explanation": (
                    "A single `=` stores a value. In an `if`/`while` condition you "
                    "almost always want `==` to compare. This bug is easy to miss "
                    "because it may still compile."
                ),
                "example": "if (value == 10) { ... }",
            },
        )

    if re.search(r"(<=)\s*[^;\n]*(\.length\b|\.size\s*\(|len\s*\(|\.Count\b)", code):
        add_draft(
            drafts,
            {
                "id": "arrays.boundary",
                "category": "ARRAYS",
                "severity": "warning",
                "title": "Possible off-by-one array traversal",
                "how_to_fix": (
                    "When a loop index starts at 0 and runs while `i < length`, use "
                    "`<`, not `<=`. `<=` visits one element past the end."
                ),
                "explanation": (
                    "Arrays are zero-indexed. The last valid index is `length - 1`, so "
                    "`i <= length` reads a position that does not exist and can cause "
                    "wrong answers or crashes."
                ),
                "example": "for (int i = 0; i < arr.length; i++) { ... }",
            },
        )

    if re.search(r"\bwhile\s*\(\s*(true|1)\s*\)", lower) and not re.search(
        r"\b(break|return)\b", code
    ):
        add_draft(
            drafts,
            {
                "id": "loops.infinite",
                "category": "LOOPS",
                "severity": "warning",
                "title": "Possible infinite loop",
                "how_to_fix": (
                    "Make sure the loop condition can become false, or add a `break` "
                    "when the exit condition is reached."
                ),
                "explanation": (
                    "A `while (true)` loop with no `break` or `return` never stops, "
                    "which typically causes a Time Limit Exceeded verdict."
                ),
            },
        )

    has_recursion = detect_recursion(code)
    has_memo = bool(re.search(r"\b(memo|cache|dp|visited|memoize)\b", code, re.I))
    if has_recursion and not has_memo and not re.search(r"\b(if|switch)\b", code):
        add_draft(
            drafts,
            {
                "id": "recursion.base-case",
                "category": "RECURSION",
                "severity": "warning",
                "title": "Recursive function may be missing a base case",
                "how_to_fix": (
                    "Add a base case at the top of the function that returns without "
                    "calling itself (e.g. `if (n <= 1) return 1;`)."
                ),
                "explanation": (
                    "Every recursive function needs a stopping condition. Without one "
                    "it keeps calling itself until the program runs out of stack memory "
                    "and crashes."
                ),
                "example": "if (n <= 1) return 1;",
            },
        )

    if re.search(r"/\s*0\b(?!\.\d)", code):
        add_draft(
            drafts,
            {
                "id": "math.divide-zero",
                "category": "MATH",
                "severity": "warning",
                "title": "Division by zero",
                "how_to_fix": "Guard the divisor: only divide when it is non-zero.",
                "explanation": (
                    "Dividing an integer by zero crashes the program (or produces "
                    "`Infinity`/`NaN` for floating point)."
                ),
                "example": "if (divisor != 0) result = value / divisor;",
            },
        )

    if static_lang:
        has_typed_fn = re.search(
            r"\b(int|double|float|long|bool|boolean|String|string|char)\s+\w+\s*\([^)]*\)\s*\{",
            code,
        )
        if has_typed_fn and not re.search(r"\breturn\b", code) and not re.search(
            r"\bvoid\b", code
        ):
            add_draft(
                drafts,
                {
                    "id": "logic.missing-return",
                    "category": "CONDITIONALS",
                    "severity": "warning",
                    "title": "A value-returning function may not return anything",
                    "how_to_fix": (
                        "Ensure every non-`void` function returns a value on all paths."
                    ),
                    "explanation": (
                        "Functions that declare a return type (like `int`) must return "
                        "a value. Missing a `return` causes a compile error or undefined "
                        "behaviour."
                    ),
                },
            )

    if re.search(
        r'\b(system\s*\(\s*"pause"|getch\s*\(\s*\)|input\s*\(\s*"press)', code, re.I
    ):
        add_draft(
            drafts,
            {
                "id": "basics.debug-leftover",
                "category": "BASICS",
                "severity": "suggestion",
                "title": "Leftover interactive/debug code",
                "how_to_fix": (
                    'Remove `system("pause")`, `getch()`, and prompt-style inputs before '
                    "submitting."
                ),
                "explanation": (
                    "These pause the program and wait for a key/line. In an automated "
                    "judge there is no human to press a key, so the program times out."
                ),
            },
        )

    # ---- Readability checks --------------------------------------------------
    single_letter_vars = re.findall(
        r"\b(?:let|var|const|int|float|double|char|long|bool|string|String|def)\s+([a-z])\b",
        code,
    )
    if len(single_letter_vars) >= 2:
        add_draft(
            drafts,
            {
                "id": "basics.naming",
                "category": "BASICS",
                "severity": "suggestion",
                "title": "Prefer descriptive variable names",
                "how_to_fix": (
                    "Rename variables like `a`, `b`, `x` to meaningful names such as "
                    "`total`, `count`, or `userScore`."
                ),
                "explanation": (
                    "Clear names make code easier to read and debug, and help you spot "
                    "mistakes faster. Short names are fine for loop counters like `i`."
                ),
            },
        )

    if detect_duplicated_blocks(code):
        add_draft(
            drafts,
            {
                "id": "debugging.duplication",
                "category": "DEBUGGING",
                "severity": "suggestion",
                "title": "Repeated logic can be refactored",
                "how_to_fix": (
                    "Move repeated lines into a helper function and call it from both "
                    "places."
                ),
                "explanation": (
                    "Duplicated logic is harder to maintain: a fix in one copy is easy "
                    "to forget in the other. A small helper function removes the "
                    "repetition."
                ),
            },
        )

    # ---- JobStatus-driven guidance ---------------------------------------------
    failed_tests = data.failed_test_count or 0
    if data.verdict == "COMPILATION_ERROR":
        add_draft(
            drafts,
            {
                "id": "verdict.compilation",
                "category": "SYNTAX",
                "severity": "error",
                "title": "The compiler rejected your code",
                "how_to_fix": (
                    "Read the first compiler error top-down. Fix that single error, then "
                    "re-run; later errors are often caused by the first one."
                ),
                "explanation": (
                    "The program never ran because it could not be compiled. "
                    + (
                        excerpt(data.compile_output)
                        or "Check for typos, missing semicolons, and type mismatches."
                    )
                ),
            },
        )
    elif data.verdict == "RUNTIME_ERROR":
        add_draft(
            drafts,
            {
                "id": "verdict.runtime",
                "category": "DEBUGGING",
                "severity": "error",
                "title": "The program crashed while running",
                "how_to_fix": (
                    "Add checks before indexing or dividing, and print intermediate "
                    "values to find where it crashes."
                ),
                "explanation": (
                    "A runtime error means the code compiled but crashed. "
                    + (
                        excerpt(data.stderr)
                        or "Common causes are out-of-range indices, null/undefined "
                        "access, division by zero, or stack overflow."
                    )
                ),
            },
        )
    elif data.verdict == "TIME_LIMIT_EXCEEDED":
        add_draft(
            drafts,
            {
                "id": "verdict.tle",
                "category": "COMPLEXITY",
                "severity": "warning",
                "title": "Your solution is too slow",
                "how_to_fix": (
                    "Look for nested loops that can be replaced with a single pass, "
                    "sorting, a hash map, or binary search."
                ),
                "explanation": (
                    "The program was still running when the time limit expired. "
                    "Reducing the number of operations, usually by removing an inner "
                    "loop or caching repeated work, is the key fix."
                ),
            },
        )
    elif data.verdict in {"WRONG_ANSWER", "PARTIAL_SUCCESS"} and failed_tests > 0:
        add_draft(
            drafts,
            {
                "id": "debugging.edge-cases",
                "category": "DEBUGGING",
                "severity": "warning",
                "title": "Output does not match on every test",
                "how_to_fix": (
                    "Test edge cases by hand: empty input, a single element, duplicates, "
                    "negative numbers, and the maximum size. Also check for extra spaces "
                    "or missing newlines."
                ),
                "explanation": (
                    f"Your program passed some tests but failed {failed_tests} of "
                    f"{data.total_test_count or failed_tests}. This usually points to a "
                    "boundary condition or a special case the logic does not handle yet."
                ),
            },
        )

    # ---- Complexity ----------------------------------------------------------
    depth = estimate_loop_depth(code, language)
    time_complexity = complexity_from_depth(depth)

    if has_recursion and not has_memo:
        time_complexity = (
            "Potentially exponential (recursion without memoization)"
            if depth == 0
            else f"{time_complexity} plus recursive calls"
        )
    elif depth <= 1 and re.search(r"\.sort\s*\(|\bsorted\s*\(", code):
        time_complexity = "O(n log n)"

    space_complexity = "O(1)"
    if re.search(
        r"\bnew\s+Array\b|\bnew\s+int\s*\[|\bnew\s+vector\b|\[\s*0\s*\]\s*\*|\[\s*None\s*\]\s*\*|\bvector\s*<",
        code,
    ) or re.search(r"\.push\s*\(|\.append\s*\(", code):
        space_complexity = "O(n)"
    if has_recursion:
        space_complexity = (
            "O(n) (plus recursion stack)"
            if space_complexity == "O(n)"
            else "O(n) recursion stack"
        )

    # ---- Compose summary -----------------------------------------------------
    rank = {"error": 0, "warning": 1, "suggestion": 2}
    ordered = sorted(drafts, key=lambda item: rank.get(item["severity"], 3))
    top = ordered[:8]

    if data.verdict == "ACCEPTED" and not any(
        item["severity"] == "error" for item in top
    ):
        summary = (
            "Nice work, your solution matches all the tests we checked. "
            "Review the suggestions below to make it cleaner and easier to read."
        )
    elif not top:
        summary = (
            "Your code looks structurally sound. The remaining difference is likely a "
            "subtle logic or formatting issue. Try the edge cases suggested below."
        )
    else:
        summary = (
            f"Here is what stands out first: {top[0]['title'].lower()}. Once that is "
            "fixed, work through the notes below one at a time."
        )

    improved_example = next(
        (item["example"] for item in top if item.get("example")), None
    )

    return {
        "summary": summary,
        "issues": top,
        "time_complexity": time_complexity,
        "space_complexity": space_complexity,
        "improved_example": improved_example,
        "source": "HEURISTIC",
        "model": None,
    }

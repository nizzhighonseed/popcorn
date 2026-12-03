import type {
  AnalysisResult,
  CodeIssue,
  LanguageCode,
  TopicKey,
  VerdictCode,
} from "@/lib/types";

export interface AnalyzeInput {
  language: LanguageCode;
  sourceCode: string;
  verdict: VerdictCode;
  compileOutput?: string;
  stderr?: string;
  stdout?: string;
  problemTitle?: string;
  problemTopic?: TopicKey;
  failedTestCount?: number;
  totalTestCount?: number;
}

const STATIC_LANGS: LanguageCode[] = ["C", "CPP", "JAVA", "CSHARP"];

interface Draft extends Omit<CodeIssue, "explanation"> {
  explanation: string;
}

function addDraft(drafts: Draft[], draft: Draft) {
  if (drafts.some((d) => d.id === draft.id)) return;
  drafts.push(draft);
}

function excerpt(text: string | undefined, max = 280): string {
  if (!text) return "";
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max)}…`;
}

function countChar(code: string, ch: string): number {
  let count = 0;
  for (const c of code) if (c === ch) count++;
  return count;
}

function estimateLoopDepth(code: string, language: LanguageCode): number {
  const lines = code.split("\n");
  let maxDepth = 0;

  if (language === "PYTHON") {
    const stack: number[] = [];
    for (const raw of lines) {
      if (!raw.trim() || raw.trim().startsWith("#")) continue;
      const indent = raw.match(/^\s*/)?.[0].length ?? 0;
      const isLoop = /^(for|while)\b/.test(raw.trim());
      while (stack.length && indent <= stack[stack.length - 1]!) stack.pop();
      if (isLoop) {
        stack.push(indent);
        maxDepth = Math.max(maxDepth, stack.length);
      }
    }
    return maxDepth;
  }

  let brace = 0;
  const loopBraces: number[] = [];
  for (const line of lines) {
    const isLoop = /\b(for|while)\s*\(/.test(line);
    if (isLoop) {
      loopBraces.push(brace);
      maxDepth = Math.max(maxDepth, loopBraces.length);
    }
    for (const ch of line) {
      if (ch === "{") brace++;
      else if (ch === "}") brace--;
    }
    while (loopBraces.length && brace <= loopBraces[loopBraces.length - 1]!) {
      loopBraces.pop();
    }
  }
  return maxDepth;
}

function detectRecursion(code: string): boolean {
  const defRe =
    /(?:def\s+|function\s+|(?:public|private|protected|static|void|int|double|float|long|bool|boolean|string|String|char)\s+)([A-Za-z_]\w*)\s*\(/g;
  const names = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = defRe.exec(code))) {
    const name = match[1]!;
    if (!["if", "for", "while", "switch", "catch", "main", "Main"].includes(name)) {
      names.add(name);
    }
  }
  for (const name of names) {
    const occurrences = code.match(new RegExp(`\\b${name}\\s*\\(`, "g"));
    if (occurrences && occurrences.length >= 2) return true;
  }
  return false;
}

function detectDuplicatedBlocks(code: string): boolean {
  const lines = code
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && !l.startsWith("//") && !l.startsWith("#"));
  if (lines.length < 8) return false;
  const seen = new Map<string, number>();
  for (let i = 0; i + 2 < lines.length; i++) {
    const key = lines.slice(i, i + 3).join("|");
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count >= 2) return true;
  }
  return false;
}

function complexityFromDepth(depth: number): string {
  if (depth >= 4) return "O(n^4) or worse (deeply nested loops)";
  if (depth === 3) return "O(n^3)";
  if (depth === 2) return "O(n^2)";
  if (depth === 1) return "O(n)";
  return "O(1)";
}

/**
 * Deterministic, offline static analyzer. It powers the educational feedback
 * when no LLM is configured, and acts as the fallback when the LLM call fails.
 * The goal is useful, beginner-friendly guidance — not a perfect compiler.
 */
export function heuristicAnalyze(input: AnalyzeInput): AnalysisResult {
  const { language, sourceCode } = input;
  const code = sourceCode ?? "";
  const drafts: Draft[] = [];
  const lower = code.toLowerCase();
  const staticLang = STATIC_LANGS.includes(language);

  // ---- Syntax-level checks -------------------------------------------------
  const braces = countChar(code, "{") - countChar(code, "}");
  const parens = countChar(code, "(") - countChar(code, ")");
  if (braces !== 0 || parens !== 0) {
    addDraft(drafts, {
      id: "syntax.brackets",
      category: "SYNTAX",
      severity: "error",
      title: "Unbalanced brackets or parentheses",
      howToFix:
        "Count the opening and closing pairs, and use your editor's bracket matching. Most bracket errors come from a missing closing brace at the end of a block.",
      explanation:
        "Your code has a mismatched number of curly braces `{}` or parentheses `()`. The compiler cannot understand where a block starts or ends, which usually causes a cascade of confusing errors.",
    });
  }

  if (language === "PYTHON" && /^(?=.*\n\t)(?=.*\n    )/m.test(code)) {
    addDraft(drafts, {
      id: "syntax.mixed-indentation",
      category: "SYNTAX",
      severity: "warning",
      title: "Mixed tabs and spaces",
      howToFix: "Use only spaces (4 per level) or configure your editor to convert tabs to spaces.",
      explanation:
        "Python is strict about indentation. Mixing tabs and spaces can raise `IndentationError` or silently change which block a line belongs to.",
    });
  }

  if (language === "PYTHON" && /^\s*print\s+[^(\n]/m.test(code)) {
    addDraft(drafts, {
      id: "syntax.python2-print",
      category: "SYNTAX",
      severity: "error",
      title: "`print` used like Python 2",
      howToFix: "Call print as a function: `print(value)`.",
      explanation:
        "In Python 3 `print` is a function, so it needs parentheses. Without them you get a `SyntaxError`.",
      example: "print(answer)",
    });
  }

  if (language === "JAVA") {
    const publicClass = /public\s+(?:final\s+)?class\s+(\w+)/.exec(code);
    if (publicClass && publicClass[1] !== "Main") {
      addDraft(drafts, {
        id: "java.class-name",
        category: "SYNTAX",
        severity: "error",
        title: `Public class should be named Main, not ${publicClass[1]}`,
        howToFix: "Rename the public class to `Main` (the runner compiles `Main.java`).",
        explanation:
          "Java requires a public class name to match its file name. The runner saves your file as `Main.java`, so the public class must be `Main`.",
        example: "public class Main { ... }",
      });
    }
    if (/\bScanner\b/.test(code) && !/import\s+java\.util(\.[*]|\.Scanner)\s*;/.test(code)) {
      addDraft(drafts, {
        id: "java.import-scanner",
        category: "SYNTAX",
        severity: "warning",
        title: "Missing `java.util` import for Scanner",
        howToFix: "Add `import java.util.*;` at the top of the file.",
        explanation:
          "You used `Scanner` but did not import it, so the compiler cannot find the class.",
        example: "import java.util.*;",
      });
    }
  }

  if ((language === "C" || language === "CPP") && /\b(printf|scanf)\b/.test(code)) {
    const hasStdio =
      /#include\s*<(stdio\.h|cstdio)>/.test(code) ||
      /#include\s*<bits\/stdc\+\+\.h>/.test(code);
    if (!hasStdio) {
      addDraft(drafts, {
        id: "c.missing-stdio",
        category: "SYNTAX",
        severity: "error",
        title: "Missing `<stdio.h>` include",
        howToFix: "Add `#include <stdio.h>` at the top (or `#include <bits/stdc++.h>` for C++).",
        explanation:
          "`printf`/`scanf` are declared in `<stdio.h>`. Without the include the compiler warns or fails to find them.",
        example: "#include <stdio.h>",
      });
    }
  }

  if (language === "CPP" && /\b(cout|cin|endl)\b/.test(code)) {
    const hasIo =
      /#include\s*<(iostream|bits\/stdc\+\+\.h)>/.test(code);
    if (!hasIo) {
      addDraft(drafts, {
        id: "cpp.missing-iostream",
        category: "SYNTAX",
        severity: "error",
        title: "Missing `<iostream>` include",
        howToFix: "Add `#include <iostream>` (or `#include <bits/stdc++.h>`).",
        explanation:
          "`cin`, `cout`, and `endl` live in `<iostream>` and the `std` namespace.",
        example: "#include <iostream>\nusing namespace std;",
      });
    }
  }

  if (language === "CSHARP" && /\bConsole\./.test(code) && !/using\s+System\s*;/.test(code)) {
    addDraft(drafts, {
      id: "csharp.using-system",
      category: "SYNTAX",
      severity: "warning",
      title: "Missing `using System;`",
      howToFix: "Add `using System;` at the top of the file.",
      explanation: "`Console` is part of the `System` namespace.",
      example: "using System;",
    });
  }

  // ---- Logic / correctness checks -----------------------------------------
  if (/\b(if|while)\s*\([^=!<>]*[^=!<>]=[^=][^)]*\)/.test(code)) {
    addDraft(drafts, {
      id: "logic.assignment-in-condition",
      category: "CONDITIONALS",
      severity: "warning",
      title: "Assignment (`=`) inside a condition",
      howToFix: "Use `==` to compare values; use `=` only to assign.",
      explanation:
        "A single `=` stores a value. In an `if`/`while` condition you almost always want `==` to compare. This bug is easy to miss because it may still compile.",
      example: "if (value == 10) { ... }",
    });
  }

  if (/(<=)\s*[^;\n]*(\.length\b|\.size\s*\(|len\s*\(|\.Count\b)/.test(code)) {
    addDraft(drafts, {
      id: "arrays.boundary",
      category: "ARRAYS",
      severity: "warning",
      title: "Possible off-by-one array traversal",
      howToFix:
        "When a loop index starts at 0 and runs while `i < length`, use `<`, not `<=`. `<=` visits one element past the end.",
      explanation:
        "Arrays are zero-indexed. The last valid index is `length - 1`, so `i <= length` reads a position that does not exist and can cause wrong answers or crashes.",
      example: "for (int i = 0; i < arr.length; i++) { ... }",
    });
  }

  if (/\bwhile\s*\(\s*(true|1)\s*\)/.test(lower) && !/\b(break|return)\b/.test(code)) {
    addDraft(drafts, {
      id: "loops.infinite",
      category: "LOOPS",
      severity: "warning",
      title: "Possible infinite loop",
      howToFix:
        "Make sure the loop condition can become false, or add a `break` when the exit condition is reached.",
      explanation:
        "A `while (true)` loop with no `break` or `return` never stops, which typically causes a Time Limit Exceeded verdict.",
    });
  }

  const hasRecursion = detectRecursion(code);
  const hasMemo = /\b(memo|cache|dp|visited|memoize)\b/i.test(code);
  if (hasRecursion && !hasMemo && !/\b(if|switch)\b/.test(code)) {
    addDraft(drafts, {
      id: "recursion.base-case",
      category: "RECURSION",
      severity: "warning",
      title: "Recursive function may be missing a base case",
      howToFix:
        "Add a base case at the top of the function that returns without calling itself (e.g. `if (n <= 1) return 1;`).",
      explanation:
        "Every recursive function needs a stopping condition. Without one it keeps calling itself until the program runs out of stack memory and crashes.",
      example: "if (n <= 1) return 1;",
    });
  }

  if (/\/\s*0\b(?!\.\d)/.test(code)) {
    addDraft(drafts, {
      id: "math.divide-zero",
      category: "MATH",
      severity: "warning",
      title: "Division by zero",
      howToFix: "Guard the divisor: only divide when it is non-zero.",
      explanation:
        "Dividing an integer by zero crashes the program (or produces `Infinity`/`NaN` for floating point).",
      example: "if (divisor != 0) result = value / divisor;",
    });
  }

  if (staticLang) {
    const hasTypedFn =
      /\b(int|double|float|long|bool|boolean|String|string|char)\s+\w+\s*\([^)]*\)\s*\{/.test(
        code
      );
    if (hasTypedFn && !/\breturn\b/.test(code) && !/\bvoid\b/.test(code)) {
      addDraft(drafts, {
        id: "logic.missing-return",
        category: "CONDITIONALS",
        severity: "warning",
        title: "A value-returning function may not return anything",
        howToFix: "Ensure every non-`void` function returns a value on all paths.",
        explanation:
          "Functions that declare a return type (like `int`) must return a value. Missing a `return` causes a compile error or undefined behaviour.",
      });
    }
  }

  if (/\b(system\s*\(\s*"pause"|getch\s*\(\s*\)|input\s*\(\s*"press)/i.test(code)) {
    addDraft(drafts, {
      id: "basics.debug-leftover",
      category: "BASICS",
      severity: "suggestion",
      title: "Leftover interactive/debug code",
      howToFix: "Remove `system(\"pause\")`, `getch()`, and prompt-style inputs before submitting.",
      explanation:
        "These pause the program and wait for a key/line. In an automated judge there is no human to press a key, so the program times out.",
    });
  }

  // ---- Readability checks --------------------------------------------------
  const singleLetterVars =
    code.match(
      /\b(?:let|var|const|int|float|double|char|long|bool|string|String|def)\s+([a-z])\b/g
    ) ?? [];
  if (singleLetterVars.length >= 2) {
    addDraft(drafts, {
      id: "basics.naming",
      category: "BASICS",
      severity: "suggestion",
      title: "Prefer descriptive variable names",
      howToFix: "Rename variables like `a`, `b`, `x` to meaningful names such as `total`, `count`, or `userScore`.",
      explanation:
        "Clear names make code easier to read and debug, and help you spot mistakes faster. Short names are fine for loop counters like `i`.",
    });
  }

  if (detectDuplicatedBlocks(code)) {
    addDraft(drafts, {
      id: "debugging.duplication",
      category: "DEBUGGING",
      severity: "suggestion",
      title: "Repeated logic can be refactored",
      howToFix: "Move repeated lines into a helper function and call it from both places.",
      explanation:
        "Duplicated logic is harder to maintain: a fix in one copy is easy to forget in the other. A small helper function removes the repetition.",
    });
  }

  // ---- Verdict-driven guidance --------------------------------------------
  const failedTests = input.failedTestCount ?? 0;
  if (input.verdict === "COMPILATION_ERROR") {
    addDraft(drafts, {
      id: "verdict.compilation",
      category: "SYNTAX",
      severity: "error",
      title: "The compiler rejected your code",
      howToFix:
        "Read the first compiler error top-down. Fix that single error, then re-run; later errors are often caused by the first one.",
      explanation: `The program never ran because it could not be compiled. ${
        excerpt(input.compileOutput) || "Check for typos, missing semicolons, and type mismatches."
      }`,
    });
  } else if (input.verdict === "RUNTIME_ERROR") {
    addDraft(drafts, {
      id: "verdict.runtime",
      category: "DEBUGGING",
      severity: "error",
      title: "The program crashed while running",
      howToFix:
        "Add checks before indexing or dividing, and print intermediate values to find where it crashes.",
      explanation: `A runtime error means the code compiled but crashed. ${
        excerpt(input.stderr) ||
        "Common causes are out-of-range indices, null/undefined access, division by zero, or stack overflow."
      }`,
    });
  } else if (input.verdict === "TIME_LIMIT_EXCEEDED") {
    addDraft(drafts, {
      id: "verdict.tle",
      category: "COMPLEXITY",
      severity: "warning",
      title: "Your solution is too slow",
      howToFix:
        "Look for nested loops that can be replaced with a single pass, sorting, a hash map, or binary search.",
      explanation:
        "The program was still running when the time limit expired. Reducing the number of operations — usually by removing an inner loop or caching repeated work — is the key fix.",
    });
  } else if (
    (input.verdict === "WRONG_ANSWER" || input.verdict === "PARTIAL_SUCCESS") &&
    failedTests > 0
  ) {
    addDraft(drafts, {
      id: "debugging.edge-cases",
      category: "DEBUGGING",
      severity: "warning",
      title: "Output does not match on every test",
      howToFix:
        "Test edge cases by hand: empty input, a single element, duplicates, negative numbers, and the maximum size. Also check for extra spaces or missing newlines.",
      explanation: `Your program passed some tests but failed ${failedTests} of ${
        input.totalTestCount ?? failedTests
      }. This usually points to a boundary condition or a special case the logic does not handle yet.`,
    });
  }

  // ---- Complexity ----------------------------------------------------------
  const depth = estimateLoopDepth(code, language);
  let timeComplexity = complexityFromDepth(depth);

  if (hasRecursion && !hasMemo) {
    timeComplexity =
      depth === 0
        ? "Potentially exponential (recursion without memoization)"
        : `${timeComplexity} plus recursive calls`;
  } else if (
    (depth <= 1 && /\.sort\s*\(|\bsorted\s*\(/.test(code)) ||
    (depth === 0 && /\.sort\s*\(|\bsorted\s*\(/.test(code))
  ) {
    timeComplexity = "O(n log n)";
  }

  let spaceComplexity = "O(1)";
  if (
    /\bnew\s+Array\b|\bnew\s+int\s*\[|\bnew\s+vector\b|\[\s*0\s*\]\s*\*|\[\s*None\s*\]\s*\*|\bvector\s*</.test(
      code
    ) ||
    /\.push\s*\(|\.append\s*\(/.test(code)
  ) {
    spaceComplexity = "O(n)";
  }
  if (hasRecursion) {
    spaceComplexity = spaceComplexity === "O(n)" ? "O(n) (plus recursion stack)" : "O(n) recursion stack";
  }

  // ---- Compose summary -----------------------------------------------------
  const sorted = drafts.sort((a, b) => {
    const rank = { error: 0, warning: 1, suggestion: 2 } as const;
    return rank[a.severity] - rank[b.severity];
  });
  const top = sorted.slice(0, 8);

  let summary: string;
  if (input.verdict === "ACCEPTED" && !top.some((d) => d.severity === "error")) {
    summary =
      "Nice work — your solution matches all the tests we checked. " +
      "Review the suggestions below to make it cleaner and easier to read.";
  } else if (top.length === 0) {
    summary =
      "Your code looks structurally sound. The remaining difference is likely a subtle logic or formatting issue — try the edge cases suggested below.";
  } else {
    const first = top[0]!;
    summary = `Here is what stands out first: ${first.title.toLowerCase()}. Once that is fixed, work through the notes below one at a time.`;
  }

  const improvedExample = top.find((d) => d.example)?.example;

  return {
    summary,
    issues: top.map(({ id, category, severity, title, explanation, howToFix, example }) => ({
      id,
      category,
      severity,
      title,
      explanation,
      howToFix,
      example,
    })),
    timeComplexity,
    spaceComplexity,
    improvedExample,
    source: "HEURISTIC",
  };
}

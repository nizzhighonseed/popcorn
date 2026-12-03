import { describe, expect, it } from "vitest";
import { heuristicAnalyze } from "@/lib/ai/heuristic";

describe("heuristicAnalyze", () => {
  it("estimates quadratic complexity for nested loops", () => {
    const analysis = heuristicAnalyze({
      language: "PYTHON",
      verdict: "ACCEPTED",
      sourceCode: [
        "for i in range(n):",
        "    for j in range(n):",
        "        print(i + j)",
      ].join("\n"),
    });

    expect(analysis.source).toBe("HEURISTIC");
    expect(analysis.timeComplexity).toContain("O(n^2)");
    expect(analysis.issues.every((issue) => !issue.id.startsWith("syntax."))).toBe(
      true
    );
  });

  it("flags Python 2 style print statements", () => {
    const analysis = heuristicAnalyze({
      language: "PYTHON",
      verdict: "COMPILATION_ERROR",
      sourceCode: 'print "hello"',
    });

    expect(analysis.issues.map((issue) => issue.id)).toContain(
      "syntax.python2-print"
    );
  });

  it("flags unbalanced brackets", () => {
    const analysis = heuristicAnalyze({
      language: "PYTHON",
      verdict: "COMPILATION_ERROR",
      sourceCode: "def solve(:",
    });

    const issue = analysis.issues.find((i) => i.id === "syntax.brackets");
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe("error");
  });

  it("turns compiler output into actionable feedback", () => {
    const analysis = heuristicAnalyze({
      language: "CPP",
      verdict: "COMPILATION_ERROR",
      sourceCode: "#include <iostream>\nint main() { return 0; }",
      compileOutput: "main.cpp:2:1: error: expected ';'",
    });

    const issue = analysis.issues.find((i) => i.id === "verdict.compilation");
    expect(issue).toBeDefined();
    expect(issue?.explanation).toContain("expected");
  });

  it("always returns a summary and basic complexity fields", () => {
    const analysis = heuristicAnalyze({
      language: "JAVASCRIPT",
      verdict: "ACCEPTED",
      sourceCode: "console.log('hi')",
    });

    expect(analysis.summary.length).toBeGreaterThan(0);
    expect(analysis.timeComplexity.length).toBeGreaterThan(0);
    expect(analysis.spaceComplexity.length).toBeGreaterThan(0);
  });
});

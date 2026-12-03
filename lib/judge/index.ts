import type {
  JudgeSummary,
  JudgeTestInput,
  JudgeTestResult,
  VerdictCode,
} from "@/lib/types";
import type { ExecutionProvider, RunRequest, RunResult } from "@/lib/runner/types";
import { outputsMatch } from "@/lib/judge/normalize";

const FAILURE_PRIORITY: VerdictCode[] = [
  "COMPILATION_ERROR",
  "INTERNAL_ERROR",
  "TIME_LIMIT_EXCEEDED",
  "RUNTIME_ERROR",
  "WRONG_ANSWER",
];

function worstVerdict(verdicts: VerdictCode[]): VerdictCode {
  for (const candidate of FAILURE_PRIORITY) {
    if (verdicts.includes(candidate)) return candidate;
  }
  return "WRONG_ANSWER";
}

export interface JudgeOptions {
  provider: ExecutionProvider;
  request: Omit<RunRequest, "stdin">;
  tests: JudgeTestInput[];
  /** Stop at the first failing test (useful for submission speed). */
  failFast?: boolean;
}

/**
 * Run source code against each test case and compute an overall verdict.
 * Compilation errors short-circuit: remaining tests are marked failed without
 * re-running the compiler.
 */
export async function judge({
  provider,
  request,
  tests,
  failFast = false,
}: JudgeOptions): Promise<JudgeSummary & { lastRun?: RunResult }> {
  if (tests.length === 0) {
    return {
      verdict: "INTERNAL_ERROR",
      passedTests: 0,
      totalTests: 0,
      score: 0,
      results: [],
    };
  }

  const results: JudgeTestResult[] = [];
  const verdicts: VerdictCode[] = [];
  let lastRun: RunResult | undefined;
  let aborted = false;

  for (const test of tests) {
    if (aborted) {
      results.push({
        testCaseId: test.id,
        order: test.order,
        isSample: test.isSample,
        passed: false,
        input: test.input,
        expectedOutput: test.isSample ? test.expectedOutput : undefined,
        actualOutput: "",
        stderr: lastRun?.compileOutput || lastRun?.errorMessage || "",
        executionTimeMs: 0,
        memoryKb: 0,
      });
      continue;
    }

    const run = await provider.run({ ...request, stdin: test.input });
    lastRun = run;
    verdicts.push(run.verdict);

    const passed =
      run.verdict === "ACCEPTED" && outputsMatch(run.stdout, test.expectedOutput);

    results.push({
      testCaseId: test.id,
      order: test.order,
      isSample: test.isSample,
      passed,
      input: test.input,
      expectedOutput: test.isSample ? test.expectedOutput : undefined,
      actualOutput: run.stdout,
      stderr: run.stderr || run.compileOutput || run.errorMessage || "",
      executionTimeMs: run.executionTimeMs,
      memoryKb: run.memoryKb,
    });

    if (
      run.verdict === "COMPILATION_ERROR" ||
      run.verdict === "INTERNAL_ERROR"
    ) {
      aborted = true;
    }
    if (failFast && !passed) {
      aborted = true;
    }
  }

  const totalTests = tests.length;
  const passedTests = results.filter((r) => r.passed).length;
  const score = Math.round((passedTests / totalTests) * 100);

  let verdict: VerdictCode;
  if (passedTests === totalTests) verdict = "ACCEPTED";
  else if (passedTests > 0) verdict = "PARTIAL_SUCCESS";
  else verdict = worstVerdict(verdicts);

  return { verdict, passedTests, totalTests, score, results, lastRun };
}

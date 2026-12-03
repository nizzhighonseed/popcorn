import { describe, expect, it } from "vitest";
import { judge } from "@/lib/judge";
import { emptyResult } from "@/lib/runner/types";
import type {
  ExecutionProvider,
  RunRequest,
  RunResult,
} from "@/lib/runner/types";
import type { JudgeTestInput, VerdictCode } from "@/lib/types";

function result(
  verdict: VerdictCode,
  stdout = "",
  extra: Partial<RunResult> = {}
): RunResult {
  return { ...emptyResult("fake", verdict), verdict, stdout, ...extra };
}

class FakeProvider implements ExecutionProvider {
  readonly name = "fake";
  calls = 0;
  private outputs: RunResult[];

  constructor(outputs: RunResult[]) {
    this.outputs = outputs;
  }

  async isAvailable() {
    return true;
  }

  async run(_request: RunRequest) {
    const next = this.outputs[this.calls] ?? this.outputs[this.outputs.length - 1];
    this.calls += 1;
    return next;
  }
}

function test(id: string, expectedOutput: string, isSample = false): JudgeTestInput {
  return { id, order: Number(id), input: "", expectedOutput, isSample };
}

const request = {
  language: "PYTHON" as const,
  sourceCode: "print(1)",
  timeLimitMs: 2000,
  memoryLimitMb: 256,
};

describe("judge", () => {
  it("accepts when every test output matches", async () => {
    const provider = new FakeProvider([
      result("ACCEPTED", "5\n"),
      result("ACCEPTED", "7"),
    ]);
    const summary = await judge({
      provider,
      request,
      tests: [test("1", "5"), test("2", "7")],
    });

    expect(summary.verdict).toBe("ACCEPTED");
    expect(summary.passedTests).toBe(2);
    expect(summary.totalTests).toBe(2);
    expect(summary.score).toBe(100);
    expect(provider.calls).toBe(2);
  });

  it("returns partial success when some tests pass", async () => {
    const provider = new FakeProvider([
      result("ACCEPTED", "5"),
      result("ACCEPTED", "999"),
    ]);
    const summary = await judge({
      provider,
      request,
      tests: [test("1", "5"), test("2", "7")],
    });

    expect(summary.verdict).toBe("PARTIAL_SUCCESS");
    expect(summary.passedTests).toBe(1);
    expect(summary.score).toBe(50);
  });

  it("maps runtime failures correctly", async () => {
    const provider = new FakeProvider([
      result("RUNTIME_ERROR", "", { stderr: "division by zero" }),
    ]);
    const summary = await judge({
      provider,
      request,
      tests: [test("1", "5")],
    });

    expect(summary.verdict).toBe("RUNTIME_ERROR");
    expect(summary.results[0].stderr).toContain("division by zero");
  });

  it("short-circuits on compilation errors", async () => {
    const provider = new FakeProvider([
      result("COMPILATION_ERROR", "", { compileOutput: "syntax error" }),
      result("ACCEPTED", "5"),
    ]);
    const summary = await judge({
      provider,
      request,
      tests: [test("1", "5"), test("2", "7")],
    });

    expect(summary.verdict).toBe("COMPILATION_ERROR");
    expect(provider.calls).toBe(1);
    expect(summary.results[1].passed).toBe(false);
  });

  it("honours failFast", async () => {
    const provider = new FakeProvider([
      result("ACCEPTED", "0"),
      result("ACCEPTED", "7"),
    ]);
    const summary = await judge({
      provider,
      request,
      tests: [test("1", "5"), test("2", "7")],
      failFast: true,
    });

    expect(provider.calls).toBe(1);
    expect(summary.verdict).toBe("WRONG_ANSWER");
  });

  it("handles an empty test suite", async () => {
    const summary = await judge({
      provider: new FakeProvider([]),
      request,
      tests: [],
    });
    expect(summary.verdict).toBe("INTERNAL_ERROR");
    expect(summary.totalTests).toBe(0);
  });
});

import type { LanguageCode, VerdictCode } from "@/lib/types";

export interface RunRequest {
  language: LanguageCode;
  sourceCode: string;
  stdin: string;
  timeLimitMs: number;
  memoryLimitMb: number;
}

export interface RunResult {
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  timedOut: boolean;
  executionTimeMs: number;
  memoryKb: number;
  verdict: VerdictCode;
  errorMessage?: string;
  runner: string;
}

export interface ExecutionProvider {
  readonly name: string;
  isAvailable(): Promise<boolean>;
  run(request: RunRequest): Promise<RunResult>;
}

export function emptyResult(
  runner: string,
  verdict: VerdictCode,
  errorMessage?: string
): RunResult {
  return {
    stdout: "",
    stderr: "",
    compileOutput: "",
    exitCode: null,
    timedOut: false,
    executionTimeMs: 0,
    memoryKb: 0,
    verdict,
    errorMessage,
    runner,
  };
}

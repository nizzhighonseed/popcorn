// Shared, framework-free types. Kept free of database and Next imports so they
// can be used in edge middleware, client components, and unit tests.

export type LanguageCode =
  | "C"
  | "CPP"
  | "JAVA"
  | "PYTHON"
  | "JAVASCRIPT"
  | "CSHARP";

export type VerdictCode =
  | "QUEUED"
  | "RUNNING"
  | "ACCEPTED"
  | "WRONG_ANSWER"
  | "TIME_LIMIT_EXCEEDED"
  | "RUNTIME_ERROR"
  | "COMPILATION_ERROR"
  | "PARTIAL_SUCCESS"
  | "INTERNAL_ERROR";

export type TopicKey =
  | "BASICS"
  | "SYNTAX"
  | "LOOPS"
  | "CONDITIONALS"
  | "ARRAYS"
  | "STRINGS"
  | "RECURSION"
  | "OOP"
  | "DSA"
  | "ALGORITHMS"
  | "SEARCHING"
  | "SORTING"
  | "TREES"
  | "GRAPHS"
  | "DYNAMIC_PROGRAMMING"
  | "DBMS"
  | "COMPLEXITY"
  | "DEBUGGING"
  | "MATH";

export type IssueSeverity = "error" | "warning" | "suggestion";

export interface CodeIssue {
  /** Stable machine key, e.g. "arrays.boundary". */
  id: string;
  category: TopicKey;
  severity: IssueSeverity;
  title: string;
  /** Beginner-friendly explanation of what went wrong. */
  explanation: string;
  /** Concrete guidance on how to fix it. */
  howToFix: string;
  /** Optional short corrected snippet demonstrating the fix. */
  example?: string;
}

export interface AnalysisResult {
  summary: string;
  issues: CodeIssue[];
  timeComplexity: string;
  spaceComplexity: string;
  improvedExample?: string;
  source: "AI" | "HEURISTIC";
  model?: string;
}

export interface JudgeTestInput {
  id: string;
  order: number;
  input: string;
  expectedOutput: string;
  isSample: boolean;
}

export interface JudgeTestResult {
  testCaseId: string;
  order: number;
  isSample: boolean;
  passed: boolean;
  input: string;
  expectedOutput?: string;
  actualOutput: string;
  stderr: string;
  executionTimeMs: number;
  memoryKb: number;
}

export interface JudgeSummary {
  verdict: VerdictCode;
  passedTests: number;
  totalTests: number;
  score: number;
  results: JudgeTestResult[];
}

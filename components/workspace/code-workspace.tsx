"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { OnMount } from "@monaco-editor/react";
import {
  AlertTriangle,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Cpu,
  ExternalLink,
  Lightbulb,
  ListChecks,
  Loader2,
  Play,
  Send,
  Sparkles,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  LANGUAGES,
  starterFor,
  type LanguageConfig,
} from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";
import {
  Alert,
  Badge,
  buttonClasses,
  Button,
  Select,
  Textarea,
} from "@/components/ui";
import { VerdictBadge } from "@/components/verdict-badge";
import { DIFFICULTY_CLASSES, DIFFICULTY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { KernelPopCelebration } from "@/components/workspace/kernel-pop-celebration";

const MonacoEditor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-content-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading editor…
      </div>
    ),
  }
);

export interface WorkspaceSample {
  id: string;
  input: string;
  expectedOutput: string;
  explanation?: string | null;
}

export interface WorkspaceProblem {
  slug: string;
  title: string;
  statement: string;
  constraints: string;
  difficulty: string;
  hints: string[];
  tags: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
  topicName?: string;
  samples: WorkspaceSample[];
  starterCode: unknown;
}

interface Issue {
  id: string;
  category: string;
  severity: "error" | "warning" | "suggestion";
  title: string;
  explanation: string;
  howToFix: string;
  example?: string;
}

interface Analysis {
  summary: string;
  issues: Issue[];
  timeComplexity: string;
  spaceComplexity: string;
  improvedExample?: string;
  source: "AI" | "HEURISTIC";
  model?: string;
  aiStatus: "pending" | "ready" | "unavailable";
  aiTruncated: boolean;
}

interface TestResultItem {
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
  hidden?: boolean;
}

interface RunResponse {
  id: string;
  kind: "RUN" | "SUBMIT";
  status: string;
  passedTests: number;
  totalTests: number;
  score: number;
  executionTimeMs: number;
  memoryKb: number;
  runner: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  errorMessage: string | null;
  results: TestResultItem[];
  analysis: Analysis;
  problem: { slug: string; title: string; difficulty: string } | null;
}

const DEFAULT_LANGUAGE: LanguageCode = "PYTHON";

function buildStarterMap(problem?: WorkspaceProblem) {
  const map: Partial<Record<LanguageCode, string>> = {};
  for (const lang of LANGUAGES) {
    map[lang.code] = starterFor(problem?.starterCode, lang.code);
  }
  return map;
}

export function CodeWorkspace({
  problem,
  initialLanguage = DEFAULT_LANGUAGE,
}: {
  problem?: WorkspaceProblem;
  initialLanguage?: LanguageCode;
}) {
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [codeByLang, setCodeByLang] = useState<
    Partial<Record<LanguageCode, string>>
  >(() => buildStarterMap(problem));
  const [customInput, setCustomInput] = useState("");
  const [showInput, setShowInput] = useState(!problem);
  const [result, setResult] = useState<RunResponse | null>(null);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [loading, setLoading] = useState<"run" | "submit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<"output" | "feedback">("output");
  const [leftTab, setLeftTab] = useState<"description" | "hints" | "samples">(
    "description"
  );
  const [dark, setDark] = useState(true);
  const [explanation, setExplanation] = useState<{
    forIssue: string | null;
    text: string;
    source: string;
    jobId: string | null;
    aiStatus: "pending" | "ready" | "unavailable";
  } | null>(null);
  const [explaining, setExplaining] = useState<string | null>(null);
  const activeSubmissionRef = useRef<string | null>(null);

  const code = codeByLang[language] ?? "";
  const languageConfig = useMemo(
    () => LANGUAGES.find((l) => l.code === language) as LanguageConfig,
    [language]
  );

  useEffect(() => {
    const root = document.documentElement;
    const update = () => setDark(root.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      activeSubmissionRef.current = null;
    };
  }, []);

  function onCodeChange(value: string | undefined) {
    setCodeByLang((prev) => ({ ...prev, [language]: value ?? "" }));
  }

  async function pollAnalysis(submissionId: string) {
    for (let attempt = 0; attempt < 45; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 2_000));
      if (activeSubmissionRef.current !== submissionId) return;
      try {
        const response = await fetch(`/api/analyze/status/${submissionId}`, { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json() as { analysis: Analysis };
        if (activeSubmissionRef.current !== submissionId) return;
        setResult((current) => current?.id === submissionId ? { ...current, analysis: data.analysis } : current);
        if (data.analysis.aiStatus !== "pending") return;
      } catch {
        return;
      }
    }
  }

  async function execute(kind: "run" | "submit") {
    if (!code.trim()) {
      setError("Write some code before running it.");
      return;
    }
    if (kind === "submit" && !problem) {
      setError("Open a problem to submit a solution.");
      return;
    }
    setLoading(kind);
    setError(null);
    activeSubmissionRef.current = null;
    setExplanation(null);
    setBottomTab("output");
    try {
      // Create job via API
      const response = await fetch(kind === "run" ? "/api/jobs/run" : "/api/jobs/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          sourceCode: code,
          problemSlug: problem?.slug,
          customInput: kind === "run" ? customInput : undefined,
        }),
      });
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      const jobData = await response.json();
      const jobId = jobData.job_id;

      // Poll for job status
      let attempts = 0;
      const maxAttempts = 90; // 90 * 2s = 180s max wait
      const pollLoop = setInterval(async () => {
        attempts++;
        if (activeSubmissionRef.current !== jobId) return; // job was replaced
        try {
          const pollResponse = await fetch(`/api/jobs/${jobId}`);
          if (!pollResponse.ok) return;
          const pollData = await pollResponse.json();

          if (pollData.status === "COMPLETED") {
            clearInterval(pollLoop);
            setResult({
              ...pollData,
              jobId,
              kind,
            });
            if (pollData.verdict === "ACCEPTED") {
              setCelebrationKey((value) => value + 1);
            }
          } else if (pollData.status === "FAILED" || pollData.status === "TIMED_OUT") {
            clearInterval(pollLoop);
            setError(pollData.error_message ?? `Job ${pollData.status.toLowerCase()}`);
          } else if (pollData.status === "RUNNING") {
            // Still running, continue polling
          } else if (pollData.status === "QUEUED") {
            // Still queued, continue polling
          }
        } catch {
          // Poll error, continue trying
        }
        if (attempts >= maxAttempts) {
          clearInterval(pollLoop);
          setError("Job polling timed out. The worker may still be processing.");
        }
      }, 2000); // Poll every 2 seconds
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(null);
    }
  }

  async function pollExplanation(jobId: string) {
    for (let attempt = 0; attempt < 45; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 2_000));
      try {
        const response = await fetch(`/api/analyze/explain/${jobId}`, { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json() as { explanation: string; source: string; aiStatus: "pending" | "ready" | "unavailable" };
        setExplanation((current) => current?.jobId === jobId ? { ...current, text: data.explanation, source: data.source, aiStatus: data.aiStatus } : current);
        if (data.aiStatus !== "pending") return;
      } catch {
        return;
      }
    }
    setExplanation((current) => current?.jobId === jobId ? { ...current, aiStatus: "unavailable" } : current);
  }

  async function explain(issueId?: string) {
    if (!result) return;
    setExplaining(issueId ?? "summary");
    try {
      const response = await fetch("/api/analyze/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: result.id, issueId }),
      });
      const data = await response.json();
      if (response.ok) {
        const jobId = typeof data.jobId === "string" ? data.jobId : null;
        const aiStatus = (data.aiStatus ?? "unavailable") as "pending" | "ready" | "unavailable";
        setExplanation({ forIssue: issueId ?? null, text: data.explanation, source: data.source, jobId, aiStatus });
        if (jobId && aiStatus === "pending") void pollExplanation(jobId);
      }
    } catch {
      setError("The detailed explanation could not be requested. The run results are still available.");
    } finally {
      setExplaining(null);
    }
  }

  const handleEditorMount: OnMount = (editor, monaco) => {
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
      () => execute("run")
    );
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
      () => execute(problem ? "submit" : "run")
    );
  };

  const issueCount = result?.analysis.issues.length ?? 0;

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-col gap-3",
        problem
          ? "lg:grid lg:h-[calc(100dvh-8rem)] lg:min-h-[560px] lg:grid-cols-2 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-surface-border"
          : "lg:grid lg:h-[calc(100dvh-8rem)] lg:min-h-[560px] lg:grid-cols-1 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-surface-border"
      )}
    >
      {!problem && <h1 className="sr-only">Code Runner</h1>}
      {problem && (
        <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-surface-border bg-surface lg:rounded-none lg:border-0 lg:border-r">
          <div className="border-b border-surface-border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Link
                  href="/problems"
                  className="text-xs font-medium text-content-muted hover:text-content"
                >
                  ← Back to problems
                </Link>
                <h1 className="mt-1 text-lg font-bold leading-tight">
                  {problem.title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                      DIFFICULTY_CLASSES[problem.difficulty]
                    )}
                  >
                    {DIFFICULTY_LABELS[problem.difficulty]}
                  </span>
                  {problem.topicName && (
                    <Badge tone="neutral">{problem.topicName}</Badge>
                  )}
                  <span className="flex items-center gap-1 text-xs text-content-muted">
                    <Clock className="h-3 w-3" /> {problem.timeLimitMs} ms
                  </span>
                  <span className="flex items-center gap-1 text-xs text-content-muted">
                    <Cpu className="h-3 w-3" /> {problem.memoryLimitMb} MB
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-3 flex gap-1 border-b border-surface-border pb-0">
              {(
                [
                  ["description", "Description"],
                  ["hints", `Hints`],
                  ["samples", "Examples"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setLeftTab(key)}
                  className={cn(
                    "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
                    leftTab === key
                      ? "border-brand-500 text-brand-link"
                      : "border-transparent text-content-muted hover:text-content"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {leftTab === "description" && (
              <div className="space-y-5">
                <div className="prose-lesson text-sm text-content">
                  {problem.statement}
                </div>
                <div>
                  <h3 className="mb-1 text-sm font-semibold">Constraints</h3>
                  <div className="prose-lesson rounded-lg bg-surface-muted p-3 font-mono text-xs text-content-muted">
                    {problem.constraints}
                  </div>
                </div>
                {problem.tags.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">Tags</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {problem.tags.map((tag) => (
                        <Badge key={tag} tone="neutral">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {leftTab === "hints" && (
              <div className="space-y-3">
                {problem.hints.length === 0 ? (
                  <p className="text-sm text-content-muted">
                    No hints for this problem — give it a try!
                  </p>
                ) : (
                  problem.hints.map((hint, index) => (
                    <details
                      key={index}
                      className="rounded-lg border border-surface-border p-3"
                    >
                      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                        <Lightbulb className="h-4 w-4 text-amber-500" />
                        Hint {index + 1}
                      </summary>
                      <p className="mt-2 text-sm text-content-muted">{hint}</p>
                    </details>
                  ))
                )}
              </div>
            )}

            {leftTab === "samples" && (
              <div className="space-y-4">
                {problem.samples.length === 0 ? (
                  <p className="text-sm text-content-muted">
                    This problem has no public examples.
                  </p>
                ) : (
                  problem.samples.map((sample, index) => (
                    <div
                      key={sample.id}
                      className="rounded-lg border border-surface-border"
                    >
                      <div className="border-b border-surface-border px-3 py-2 text-xs font-semibold text-content-muted">
                        Example {index + 1}
                      </div>
                      <div className="grid gap-3 p-3 sm:grid-cols-2">
                        <div>
                          <p className="mb-1 text-xs font-medium text-content-muted">
                            Input
                          </p>
                          <pre className="overflow-x-auto rounded bg-surface-muted p-2 font-mono text-xs">
                            {sample.input || "(empty)"}
                          </pre>
                        </div>
                        <div>
                          <p className="mb-1 text-xs font-medium text-content-muted">
                            Output
                          </p>
                          <pre className="overflow-x-auto rounded bg-surface-muted p-2 font-mono text-xs">
                            {sample.expectedOutput}
                          </pre>
                        </div>
                      </div>
                      {sample.explanation && (
                        <p className="border-t border-surface-border px-3 py-2 text-xs text-content-muted">
                          {sample.explanation}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-surface-border bg-surface lg:rounded-none lg:border-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-surface-border p-3">
          <Select
            value={language}
            onChange={(event) => setLanguage(event.target.value as LanguageCode)}
            className="h-9 w-auto min-w-[9.5rem]"
            aria-label="Programming language"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </Select>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowInput((value) => !value)}
            aria-expanded={showInput}
            title="Show or hide custom standard input"
          >
            <Terminal className="h-4 w-4" />
            {showInput ? "Hide input" : "Custom input"}
          </Button>

          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => execute("run")}
              loading={loading === "run"}
              disabled={loading !== null}
              title="Run code (Ctrl/Cmd + Enter)"
              aria-keyshortcuts="Control+Enter Meta+Enter"
            >
              {loading !== "run" && <Play className="h-4 w-4" />} Run
            </Button>
            {problem && (
              <Button
                type="button"
                size="sm"
                onClick={() => execute("submit")}
                loading={loading === "submit"}
                disabled={loading !== null}
                title="Submit solution (Ctrl/Cmd + Shift + Enter)"
                aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              >
                {loading !== "submit" && <Send className="h-4 w-4" />} Submit
              </Button>
            )}
          </div>
        </div>

        {showInput && (
          <div className="border-b border-surface-border p-3">
            <label htmlFor="custom-stdin" className="mb-1 block text-xs font-medium text-content-muted">
              Standard input (stdin)
            </label>
            <Textarea
              id="custom-stdin"
              value={customInput}
              onChange={(event) => setCustomInput(event.target.value)}
              rows={3}
              placeholder={
                problem
                  ? "Optional. Leave empty to run against the sample tests."
                  : "Enter the input your program should read…"
              }
              className="font-mono text-xs"
            />
          </div>
        )}

        <div className={cn("relative min-h-[240px] flex-1 border-b border-surface-border", dark ? "bg-[#0b1220]" : "bg-white")}>
          <MonacoEditor
            height="100%"
            language={languageConfig?.monaco ?? "plaintext"}
            theme={dark ? "vs-dark" : "light"}
            value={code}
            onChange={onCodeChange}
            onMount={handleEditorMount}
            options={{
              minimap: { enabled: false },
              ariaLabel: `Code editor, ${languageConfig?.label ?? language}`,
              fontSize: 14,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: "on",
              smoothScrolling: true,
              padding: { top: 12, bottom: 12 },
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
              renderLineHighlight: "line",
              bracketPairColorization: { enabled: true },
            }}
          />
          {loading && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/20 backdrop-blur-[1px]">
              <div className="flex items-center gap-2 rounded-full border border-surface-border bg-surface px-3 py-1.5 text-sm shadow-lg">
                <Loader2 className="h-4 w-4 animate-spin text-brand-300" />
                {loading === "submit" ? "Judging your solution…" : "Running your code…"}
              </div>
            </div>
          )}
        </div>

        <div className="flex h-[300px] shrink-0 flex-col">
          <div role="tablist" aria-label="Run results" className="flex items-center gap-1 border-b border-surface-border px-3">
            <button
              type="button"
              role="tab"
              aria-selected={bottomTab === "output"}
              onClick={() => setBottomTab("output")}
              className={cn(
                "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium",
                bottomTab === "output"
                  ? "border-brand-500 text-brand-link"
                  : "border-transparent text-content-muted hover:text-content"
              )}
            >
              <Terminal className="h-4 w-4" /> Output
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={bottomTab === "feedback"}
              onClick={() => setBottomTab("feedback")}
              className={cn(
                "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium",
                bottomTab === "feedback"
                  ? "border-brand-500 text-brand-link"
                  : "border-transparent text-content-muted hover:text-content"
              )}
            >
              <BrainCircuit className="h-4 w-4" /> Feedback
              {issueCount > 0 && (
                <span className="rounded-full bg-brand-100 px-1.5 text-[10px] font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-200">
                  {issueCount}
                </span>
              )}
            </button>
          </div>

          <div className="relative min-h-0 flex-1 overflow-y-auto p-3">
            {celebrationKey > 0 && result?.status === "ACCEPTED" && (
              <KernelPopCelebration key={celebrationKey} />
            )}
            {error && (
              <Alert tone="danger" className="mb-3">
                {error}
              </Alert>
            )}

            {bottomTab === "output" && (
              <OutputPanel result={result} loading={loading} />
            )}
            {bottomTab === "feedback" && (
              <FeedbackPanel
                result={result}
                loading={loading}
                explanation={explanation}
                explaining={explaining}
                onExplain={explain}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function OutputPanel({
  result,
  loading,
}: {
  result: RunResponse | null;
  loading: "run" | "submit" | null;
}) {
  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-content-muted">
        <Loader2 className="h-5 w-5 animate-spin" />
        Executing in the sandbox…
      </div>
    );
  }
  if (!result) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-content-muted">
        <Terminal className="h-6 w-6" />
        <p>Run your code to see compiler and runtime output here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <VerdictBadge status={result.status} />
        <span className="text-xs text-content-muted">
          {result.passedTests}/{result.totalTests} tests passed
        </span>
        <span className="flex items-center gap-1 text-xs text-content-muted">
          <Clock className="h-3 w-3" /> {result.executionTimeMs} ms
        </span>
        {result.memoryKb > 0 && (
          <span className="flex items-center gap-1 text-xs text-content-muted">
            <Cpu className="h-3 w-3" /> {Math.round(result.memoryKb / 1024)} MB
          </span>
        )}
        <Badge tone="neutral">{result.runner}</Badge>
      </div>

      {result.errorMessage && (
        <Alert tone="warning" title="Code execution is not available">
          {result.errorMessage}
        </Alert>
      )}

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-content-muted">
          Standard output
        </p>
        <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
          {result.stdout || "(no output)"}
        </pre>
      </div>

      {result.compileOutput && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-rose-500">
            Compiler output
          </p>
          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-rose-300">
            {result.compileOutput}
          </pre>
        </div>
      )}

      {result.stderr && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-500">
            Standard error
          </p>
          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-amber-200">
            {result.stderr}
          </pre>
        </div>
      )}

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-content-muted">
          Test cases
        </p>
        <ul className="space-y-1.5">
          {result.results.map((test, index) => (
            <li
              key={`${test.testCaseId}-${index}`}
              className="rounded-lg border border-surface-border"
            >
              <details>
                <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="flex items-center gap-2">
                    {test.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-500" />
                    )}
                    Test {index + 1}
                    <Badge tone={test.isSample ? "info" : "neutral"}>
                      {test.isSample ? "Sample" : "Hidden"}
                    </Badge>
                  </span>
                  <span className="text-xs text-content-muted">
                    {test.executionTimeMs} ms
                  </span>
                </summary>
                <div className="space-y-2 border-t border-surface-border p-3 text-xs">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-medium text-content-muted">Input</p>
                      <pre className="max-h-24 overflow-auto rounded bg-surface-muted p-2 font-mono">
                        {test.hidden ? "Hidden" : test.input || "(empty)"}
                      </pre>
                    </div>
                    <div>
                      <p className="mb-1 font-medium text-content-muted">
                        Expected
                      </p>
                      <pre className="max-h-24 overflow-auto rounded bg-surface-muted p-2 font-mono">
                        {test.hidden
                          ? "Hidden"
                          : test.expectedOutput ?? "(not compared)"}
                      </pre>
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 font-medium text-content-muted">
                      Your output
                    </p>
                    <pre className="max-h-24 overflow-auto rounded bg-surface-muted p-2 font-mono">
                      {test.actualOutput || "(no output)"}
                    </pre>
                  </div>
                  {test.stderr && (
                    <div>
                      <p className="mb-1 font-medium text-content-muted">
                        Errors
                      </p>
                      <pre className="max-h-24 overflow-auto rounded bg-rose-50 p-2 font-mono text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                        {test.stderr}
                      </pre>
                    </div>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function FeedbackPanel({
  result,
  loading,
  explanation,
  explaining,
  onExplain,
}: {
  result: RunResponse | null;
  loading: "run" | "submit" | null;
  explanation: { forIssue: string | null; text: string; source: string; jobId: string | null; aiStatus: "pending" | "ready" | "unavailable" } | null;
  explaining: string | null;
  onExplain: (issueId?: string) => void;
}) {
  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-content-muted">
        <BrainCircuit className="h-5 w-5 animate-pulse" />
        Preparing helpful feedback…
      </div>
    );
  }
  if (!result) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-content-muted">
        <BrainCircuit className="h-6 w-6" />
        <p>
          Feedback appears after you run or submit code. It explains mistakes
          in plain language.
        </p>
      </div>
    );
  }

  const analysis = result.analysis;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={analysis.source === "AI" ? "brand" : "neutral"}>
          <Sparkles className="h-3 w-3" />
          {analysis.source === "AI" ? `Local AI suggestion${analysis.model ? ` · ${analysis.model}` : ""}` : "Quick rule-based notes"}
        </Badge>
        <Badge tone="neutral">Time {analysis.timeComplexity}</Badge>
        <Badge tone="neutral">Space {analysis.spaceComplexity}</Badge>
      </div>
      {analysis.aiStatus === "pending" && (
        <div className="flex items-start gap-2 rounded-xl border border-ice-400/20 bg-ice-400/[0.06] p-3 text-xs text-content-muted" role="status" aria-live="polite">
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-ice-300" />
          <span><strong className="text-content">Enhanced local feedback is on its way.</strong> Your compiler and judge result are ready; you can keep practicing while the model works.</span>
        </div>
      )}
      {analysis.aiStatus === "unavailable" && (
        <Alert tone="info" title="Enhanced local feedback is temporarily unavailable">
          The quick notes below are still here. The compiler and judge verdict remain the source of truth.
        </Alert>
      )}
      {analysis.aiTruncated && (
        <p className="rounded-lg border border-surface-border bg-surface-muted/60 px-3 py-2 text-[11px] leading-5 text-content-muted">For a quicker private review, only the first 12,000 code characters were sent to the local model.</p>
      )}

      <Alert tone={result.status === "ACCEPTED" ? "success" : "info"}>
        {analysis.summary}
      </Alert>

      {analysis.issues.length === 0 ? (
        <div className="rounded-lg border border-dashed border-surface-border p-4 text-sm text-content-muted">
          No specific issues found. If a hidden test still fails, try edge cases
          like empty input, single values, duplicates, or negatives.
        </div>
      ) : (
        <ul className="space-y-2">
          {analysis.issues.map((issue) => (
            <li
              key={issue.id}
              className="rounded-lg border border-surface-border p-3"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    issue.severity === "error"
                      ? "text-rose-500"
                      : issue.severity === "warning"
                        ? "text-amber-500"
                        : "text-sky-500"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{issue.title}</p>
                    <Badge
                      tone={
                        issue.severity === "error"
                          ? "danger"
                          : issue.severity === "warning"
                            ? "warning"
                            : "info"
                      }
                    >
                      {issue.severity}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-content-muted">
                    {issue.explanation}
                  </p>
                  <p className="mt-1.5 text-sm">
                    <span className="font-medium text-content">How to fix: </span>
                    <span className="text-content-muted">{issue.howToFix}</span>
                  </p>
                  {issue.example && (
                    <pre className="mt-2 overflow-x-auto rounded bg-surface-muted p-2 font-mono text-xs">
                      {issue.example}
                    </pre>
                  )}
                  <button
                    type="button"
                    onClick={() => onExplain(issue.id)}
                    title="Request a more detailed explanation from the local model"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-300 hover:text-brand-200 hover:underline"
                  >
                    {explaining === issue.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lightbulb className="h-3 w-3" />}
                    Explain in detail
                  </button>
                  {explanation && explanation.forIssue === issue.id && (
                    <div className="mt-2 rounded-lg border border-brand-300/20 bg-brand-500/[0.07] p-2 text-xs text-content">
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-brand-200">{explanation.aiStatus === "pending" && <Loader2 className="h-3 w-3 animate-spin" />}{explanation.aiStatus === "pending" ? "Local model is preparing more detail" : explanation.source === "AI" ? "Local model · suggestion" : "Quick explanation · local model unavailable"}</div>
                      {explanation.text}
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {analysis.improvedExample && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-content-muted">
            Suggested pattern (not a full rewrite)
          </p>
          <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
            {analysis.improvedExample}
          </pre>
        </div>
      )}

      <div className="rounded-lg border border-surface-border p-3 text-xs text-content-muted">
        <div className="flex items-center justify-between gap-2">
          <span>AI feedback is a suggestion, separate from the compiler and judge. Your test verdict always comes from execution.</span>
          <Button size="sm" variant="outline" onClick={() => onExplain()} loading={explaining === "summary"} title="Request a more detailed local explanation">
            <BookOpen className="h-3.5 w-3.5" /> Explain in detail
          </Button>
        </div>
        {explanation && explanation.forIssue === null && (
          <div className="mt-2 rounded-md bg-surface-muted p-2 text-content">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-brand-200">{explanation.aiStatus === "pending" && <Loader2 className="h-3 w-3 animate-spin" />}{explanation.aiStatus === "pending" ? "Local model is preparing more detail" : explanation.source === "AI" ? "Local model · suggestion" : "Quick explanation · local model unavailable"}</div>
            {explanation.text}
          </div>
        )}
      </div>

      <Link
        href={`/submissions/${result.id}`}
        className={buttonClasses("ghost", "sm", "w-full")}
      >
        <ExternalLink className="h-3.5 w-3.5" /> Open this submission
      </Link>
    </div>
  );
}

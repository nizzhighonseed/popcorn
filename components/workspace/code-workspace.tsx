"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { OnMount } from "@monaco-editor/react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Lightbulb,
  Loader2,
  Play,
  Send,
  Terminal,
  XCircle,
} from "lucide-react";
import { LANGUAGES, starterFor, type LanguageConfig } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";
import { Alert, Badge, Button, Select, Textarea } from "@/components/ui";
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

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface WorkspaceSample {
  id: string;
  input: string;
  expectedOutput: string;
  explanation: string | null;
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
  starterCode: Record<string, string>;
  samples: WorkspaceSample[];
}

export interface ExecutionResult {
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  errorMessage: string | null;
  executionTimeMs: number;
}

export interface SubmitResult extends ExecutionResult {
  jobId: string;
  kind: "submit";
}

// ---------------------------------------------------------------------------
// Job polling hook
// ---------------------------------------------------------------------------

type JobProblem = { slug: string; title: string; difficulty: string; isPublished: boolean };

type JobPollResponse = {
  job_id: string;
  status: string;
  verdict: string | null;
  stdout: string;
  stderr: string;
  compile_output: string;
  error_message: string | null;
  execution_time_ms: number;
  memory_kb?: number;
  created_at?: string | null;
  completed_at?: string | null;
};

const POLL_INTERVAL_MS = 2000;
const RUN_MAX_ATTEMPTS = 60; // 60 * 2s = 120s max wait
const SUBMIT_MAX_ATTEMPTS = 90; // 90 * 2s = 180s max wait

export function useCodeExecution(
  kind: "run" | "submit",
  language: LanguageCode,
  code: string,
  problem?: JobProblem,
  customInput?: string,
) {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExecutionResult | SubmitResult | null>(null);
  const [celebrationKey, setCelebrationKey] = useState<number>(0);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef<boolean>(true);
  const activeJobRef = useRef<string | null>(null);

  const clearPolling = useCallback(() => {
    if (pollRef.current !== null) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  // Clear polling intervals on unmount.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeJobRef.current = null;
      clearPolling();
    };
  }, [clearPolling]);

  const execute = useCallback(async () => {
    if (!code.trim()) {
      setError("Write some code before running it.");
      return;
    }

    // Cancel any in-flight polling before starting a new job.
    clearPolling();
    activeJobRef.current = null;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      let response: Response;

      if (kind === "run") {
        // Run: create job and poll for results.
        response = await fetch("/api/jobs/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language,
            sourceCode: code,
            customInput: customInput ?? "",
          }),
        });
      } else {
        // Submit: a problem must exist and be publishable.
        if (!problem || !problem.isPublished) {
          setError("Open a problem to submit a solution.");
          setLoading(false);
          return;
        }
        response = await fetch("/api/jobs/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language,
            sourceCode: code,
            problemSlug: problem.slug,
            customInput: customInput ?? "",
          }),
        });
      }

      if (!mountedRef.current) return;

      if (response.status === 401) {
        window.location.href = "/login";
        setLoading(false);
        return;
      }

      if (!response.ok) {
        let message = "Execution failed. Please try again.";
        try {
          const errData = await response.json();
          if (errData && typeof errData.detail === "string") message = errData.detail;
          else if (errData && typeof errData.error === "string") message = errData.error;
        } catch {
          // keep default message
        }
        setError(message);
        setLoading(false);
        return;
      }

      const jobData = await response.json();
      const jobId: string | undefined = jobData?.job_id ?? jobData?.jobId;

      if (!jobId) {
        setError("The execution service did not return a job. Please try again.");
        setLoading(false);
        return;
      }

      if (!mountedRef.current) return;

      activeJobRef.current = jobId;
      const maxAttempts = kind === "run" ? RUN_MAX_ATTEMPTS : SUBMIT_MAX_ATTEMPTS;
      let attempts = 0;

      // Start polling. Do NOT clear loading here — it clears on success/failure/timeout.
      pollRef.current = setInterval(() => {
        attempts += 1;
        if (!mountedRef.current) {
          clearPolling();
          return;
        }
        if (activeJobRef.current !== jobId) {
          clearPolling();
          return;
        }

        void (async () => {
          try {
            const pollResponse = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
            if (!mountedRef.current) {
              clearPolling();
              return;
            }
            if (pollResponse.status === 401) {
              clearPolling();
              window.location.href = "/login";
              setLoading(false);
              return;
            }

            if (!pollResponse.ok) {
              // Do not silently ignore failed poll responses.
              let message = `Could not check job status (HTTP ${pollResponse.status}). The worker or backend may be unavailable.`;
              try {
                const errData = await pollResponse.json();
                if (errData && typeof errData.detail === "string") message = errData.detail;
                else if (errData && typeof errData.error === "string") message = errData.error;
              } catch {
                // keep default message
              }
              clearPolling();
              if (mountedRef.current) {
                setError(message);
                setLoading(false);
              }
              return;
            }

            if (pollResponse.ok) {
              const pollData = (await pollResponse.json()) as JobPollResponse;

              if (pollData.status === "COMPLETED") {
                clearPolling();
                const base: ExecutionResult = {
                  status: pollData.verdict ?? pollData.status,
                  stdout: pollData.stdout ?? "",
                  stderr: pollData.stderr ?? "",
                  compileOutput: pollData.compile_output ?? "",
                  errorMessage: pollData.error_message ?? null,
                  executionTimeMs: pollData.execution_time_ms ?? 0,
                };
                if (kind === "submit") {
                  setResult({ ...base, jobId, kind: "submit" });
                } else {
                  setResult(base);
                }
                setLoading(false);
                if (pollData.verdict === "ACCEPTED") {
                  setCelebrationKey((value) => value + 1);
                }
              } else if (pollData.status === "FAILED" || pollData.status === "TIMED_OUT") {
                clearPolling();
                setError(pollData.error_message ?? `Job ${pollData.status.toLowerCase()}`);
                setLoading(false);
              }
              // QUEUED / RUNNING: keep polling.
            }
            // Non-OK poll responses handled above; QUEUED / RUNNING keep polling.
          } catch {
            // Network/parse error on a poll; keep trying until timeout.
          }

          if (attempts >= maxAttempts) {
            clearPolling();
            if (mountedRef.current) {
              setError("Job polling timed out. The worker may still be processing.");
              setLoading(false);
            }
          }
        })();
      }, POLL_INTERVAL_MS);
    } catch {
      clearPolling();
      if (mountedRef.current) {
        setError("Network error. Please check your connection and try again.");
        setLoading(false);
      }
    }
  }, [kind, language, code, problem, customInput, clearPolling]);

  return { execute, loading, error, result, celebrationKey, setCelebrationKey };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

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
  const [codeByLang, setCodeByLang] = useState<Partial<Record<LanguageCode, string>>>(
    () => buildStarterMap(problem),
  );
  const [customInput, setCustomInput] = useState("");
  const [showInput, setShowInput] = useState(!problem);
  const [leftTab, setLeftTab] = useState<"description" | "hints" | "samples">("description");
  const [dark, setDark] = useState(true);

  const code = codeByLang[language] ?? "";
  const languageConfig = useMemo(
    () => LANGUAGES.find((l) => l.code === language) as LanguageConfig,
    [language],
  );

  const jobProblem: JobProblem | undefined = useMemo(
    () =>
      problem
        ? { slug: problem.slug, title: problem.title, difficulty: problem.difficulty, isPublished: true }
        : undefined,
    [problem],
  );

  const runExecution = useCodeExecution("run", language, code, undefined, customInput);
  const submitExecution = useCodeExecution("submit", language, code, jobProblem, customInput);

  const loadingKind: "run" | "submit" | null = submitExecution.loading
    ? "submit"
    : runExecution.loading
      ? "run"
      : null;
  const isLoading = loadingKind !== null;
  const error = runExecution.error ?? submitExecution.error;
  const result = submitExecution.result ?? runExecution.result;
  const celebrationKey = runExecution.celebrationKey + submitExecution.celebrationKey;

  useEffect(() => {
    const root = document.documentElement;
    const update = () => setDark(root.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  function onCodeChange(value: string | undefined) {
    setCodeByLang((prev) => ({ ...prev, [language]: value ?? "" }));
  }

  function execute(kind: "run" | "submit") {
    if (kind === "submit") {
      void submitExecution.execute();
    } else {
      void runExecution.execute();
    }
  }

  const handleEditorMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => execute("run"));
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
      () => execute(problem ? "submit" : "run"),
    );
  };

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-col gap-3",
        problem
          ? "lg:grid lg:h-[calc(100dvh-8rem)] lg:min-h-[560px] lg:grid-cols-2 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-surface-border"
          : "lg:grid lg:h-[calc(100dvh-8rem)] lg:min-h-[560px] lg:grid-cols-1 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-surface-border",
      )}
    >
      {!problem && <h1 className="sr-only">Code Runner</h1>}

      {problem && (
        <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-surface-border bg-surface lg:rounded-none lg:border-0 lg:border-r">
          <div className="border-b border-surface-border p-4">
            <Link href="/problems" className="text-xs font-medium text-content-muted hover:text-content">
              ← Back to problems
            </Link>
            <h1 className="mt-1 text-lg font-bold leading-tight">{problem.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                  DIFFICULTY_CLASSES[problem.difficulty],
                )}
              >
                {DIFFICULTY_LABELS[problem.difficulty] ?? problem.difficulty}
              </span>
              {problem.topicName && <Badge tone="neutral">{problem.topicName}</Badge>}
              <span className="flex items-center gap-1 text-xs text-content-muted">
                <Clock className="h-3 w-3" /> {problem.timeLimitMs} ms
              </span>
              <span className="flex items-center gap-1 text-xs text-content-muted">
                <Cpu className="h-3 w-3" /> {problem.memoryLimitMb} MB
              </span>
            </div>
            <div className="mt-3 flex gap-1 border-b border-surface-border">
              {(
                [
                  ["description", "Description"],
                  ["hints", "Hints"],
                  ["samples", "Examples"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLeftTab(key)}
                  className={cn(
                    "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
                    leftTab === key
                      ? "border-brand-500 text-brand-link"
                      : "border-transparent text-content-muted hover:text-content",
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
                <div className="prose-lesson whitespace-pre-wrap text-sm text-content">{problem.statement}</div>
                <div>
                  <h3 className="mb-1 text-sm font-semibold">Constraints</h3>
                  <div className="prose-lesson whitespace-pre-wrap rounded-lg bg-surface-muted p-3 font-mono text-xs text-content-muted">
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
                  <p className="text-sm text-content-muted">No hints for this problem — give it a try!</p>
                ) : (
                  problem.hints.map((hint, index) => (
                    <details key={index} className="rounded-lg border border-surface-border p-3">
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
                  <p className="text-sm text-content-muted">This problem has no public examples.</p>
                ) : (
                  problem.samples.map((sample, index) => (
                    <div key={sample.id} className="rounded-lg border border-surface-border">
                      <div className="border-b border-surface-border px-3 py-2 text-xs font-semibold text-content-muted">
                        Example {index + 1}
                      </div>
                      <div className="grid gap-3 p-3 sm:grid-cols-2">
                        <div>
                          <p className="mb-1 text-xs font-medium text-content-muted">Input</p>
                          <pre className="overflow-x-auto rounded bg-surface-muted p-2 font-mono text-xs">
                            {sample.input || "(empty)"}
                          </pre>
                        </div>
                        <div>
                          <p className="mb-1 text-xs font-medium text-content-muted">Output</p>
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
              loading={loadingKind === "run"}
              disabled={isLoading}
              title="Run code (Ctrl/Cmd + Enter)"
              aria-keyshortcuts="Control+Enter Meta+Enter"
            >
              {loadingKind !== "run" && <Play className="h-4 w-4" />} Run
            </Button>
            {problem && (
              <Button
                type="button"
                size="sm"
                onClick={() => execute("submit")}
                loading={loadingKind === "submit"}
                disabled={isLoading}
                title="Submit solution (Ctrl/Cmd + Shift + Enter)"
                aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              >
                {loadingKind !== "submit" && <Send className="h-4 w-4" />} Submit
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

        <div
          className={cn(
            "relative min-h-[240px] flex-1 border-b border-surface-border",
            dark ? "bg-[#0b1220]" : "bg-white",
          )}
        >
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
          {isLoading && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/20 backdrop-blur-[1px]">
              <div className="flex items-center gap-2 rounded-full border border-surface-border bg-surface px-3 py-1.5 text-sm shadow-lg">
                <Loader2 className="h-4 w-4 animate-spin text-brand-300" />
                {loadingKind === "submit" ? "Judging your solution…" : "Running your code…"}
              </div>
            </div>
          )}
        </div>

        <div className="flex h-[300px] shrink-0 flex-col">
          <div className="flex items-center gap-1 border-b border-surface-border px-3" aria-label="Run results">
            <span className="-mb-px flex items-center gap-1.5 border-b-2 border-brand-500 px-3 py-2 text-sm font-medium text-brand-link">
              <Terminal className="h-4 w-4" /> Output
            </span>
          </div>

          <div className="relative min-h-0 flex-1 overflow-y-auto p-3">
            {celebrationKey > 0 && result?.status === "ACCEPTED" && <KernelPopCelebration key={celebrationKey} />}

            {error && (
              <Alert tone="danger" className="mb-3">
                {error}
              </Alert>
            )}

            <OutputPanel result={result} loading={isLoading} />
          </div>
        </div>
      </div>
    </div>
  );
}

function OutputPanel({ result, loading }: { result: ExecutionResult | SubmitResult | null; loading: boolean }) {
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
        <BookOpen className="h-6 w-6" />
        <p>Run your code to see compiler and runtime output here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <VerdictBadge status={result.status} />
        <span className="flex items-center gap-1 text-xs text-content-muted">
          <Clock className="h-3 w-3" /> {result.executionTimeMs} ms
        </span>
        {result.status === "ACCEPTED" ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
        ) : (
          <XCircle className="h-4 w-4 text-rose-500" />
        )}
      </div>

      {result.errorMessage && (
        <Alert tone="warning" title="Code execution note">
          {result.errorMessage}
        </Alert>
      )}

      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-content-muted">Standard output</p>
        <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
          {result.stdout.trim().length > 0 ? (
            result.stdout
          ) : result.stderr.trim().length > 0 || result.compileOutput.trim().length > 0 ? (
            <span className="text-slate-400">(no stdout; see stderr/compiler output below)</span>
          ) : result.status === "ACCEPTED" ? (
            "Program finished successfully with no output."
          ) : (
            "(no output)"
          )}
        </pre>
      </div>

      {result.compileOutput && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-rose-500">Compiler output</p>
          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-rose-300">
            {result.compileOutput}
          </pre>
        </div>
      )}

      {result.stderr && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-500">Standard error</p>
          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-amber-200">
            {result.stderr}
          </pre>
        </div>
      )}
    </div>
  );
}

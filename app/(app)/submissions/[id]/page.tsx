import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Cpu,
  Terminal,
  XCircle,
} from "lucide-react";
import { serverGet, BackendError } from "@/lib/server-api";
import { requireUser } from "@/lib/auth/guards";
import { languageLabel } from "@/lib/languages";
import { cn, formatDateTime } from "@/lib/utils";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { VerdictBadge } from "@/components/verdict-badge";
import { ExplainButton } from "@/components/submissions/explain-button";
import { DeleteAnalysisButton } from "@/components/submissions/delete-analysis-button";
import type { CodeIssue } from "@/lib/types";

export const metadata: Metadata = { title: "Submission" };
export const dynamic = "force-dynamic";

interface Submission {
  id: string;
  kind: "RUN" | "SUBMIT";
  language: string;
  sourceCode: string;
  status: string;
  passedTests: number;
  totalTests: number;
  score: number;
  stdout: string;
  stderr: string;
  compileOutput: string;
  executionTimeMs: number;
  memoryKb: number;
  runner: string | null;
  errorMessage: string | null;
  createdAt: string;
  problem: { title: string; slug: string; difficulty: string } | null;
  testResults: {
    id: string;
    order: number;
    isSample: boolean;
    passed: boolean;
    executionTimeMs: number;
    memoryKb: number;
  }[];
  analysis: {
    summary: string;
    issues: CodeIssue[];
    timeComplexity: string;
    spaceComplexity: string;
    improvedExample: string | null;
    source: "AI" | "HEURISTIC";
    model: string | null;
    aiStatus: "pending" | "ready" | "unavailable";
    aiTruncated: boolean;
  } | null;
}

export default async function SubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;

  let submission: Submission;
  try {
    submission = await serverGet<Submission>(`/submissions/${id}`);
  } catch (error) {
    if (
      error instanceof BackendError &&
      (error.status === 404 || error.status === 403)
    ) {
      notFound();
    }
    throw error;
  }

  const issues: CodeIssue[] = Array.isArray(submission.analysis?.issues)
    ? submission.analysis!.issues
    : [];

  return (
    <div className="animate-fade-in">
      <Link
        href="/submissions"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-content-muted hover:text-content"
      >
        <ArrowLeft className="h-4 w-4" /> All submissions
      </Link>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {submission.problem?.title ?? "Code runner session"}
          </h1>
          <p className="text-sm text-content-muted">
            {formatDateTime(submission.createdAt)} ·{" "}
            {languageLabel(submission.language)} ·{" "}
            {submission.kind === "SUBMIT" ? "Submission" : "Run only"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VerdictBadge status={submission.status} />
          {submission.problem && (
            <Link
              href={`/problems/${submission.problem.slug}/solve`}
              className="text-sm font-medium text-brand-link hover:underline"
            >
              Solve again
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Terminal className="h-4 w-4" /> Your code
              </CardTitle>
              <div className="flex items-center gap-2 text-xs text-content-muted">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {submission.executionTimeMs ?? 0}{" "}
                  ms
                </span>
                {submission.memoryKb ? (
                  <span className="flex items-center gap-1">
                    <Cpu className="h-3 w-3" />{" "}
                    {Math.round(submission.memoryKb / 1024)} MB
                  </span>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              <pre className="max-h-[28rem] overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                {submission.sourceCode}
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Compiler & runtime output</CardTitle>
              <p className="text-sm text-content-muted">
                This section is the raw output from the sandbox, separate from
                the guided feedback below.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">
                  {submission.passedTests}/{submission.totalTests} tests passed
                </Badge>
                <Badge tone="neutral">{submission.score}% score</Badge>
                {submission.runner && (
                  <Badge tone="neutral">runner: {submission.runner}</Badge>
                )}
              </div>
              {submission.errorMessage && (
                <Alert tone="warning" title="Execution backend">
                  {submission.errorMessage}
                </Alert>
              )}
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-content-muted">
                  Standard output
                </p>
                <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
                  {submission.stdout || "(no output)"}
                </pre>
              </div>
              {submission.compileOutput && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-rose-500">
                    Compiler output
                  </p>
                  <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-rose-300">
                    {submission.compileOutput}
                  </pre>
                </div>
              )}
              {submission.stderr && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-500">
                    Standard error
                  </p>
                  <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-amber-200">
                    {submission.stderr}
                  </pre>
                </div>
              )}

              {submission.testResults.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-content-muted">
                    Test cases
                  </p>
                  <ul className="space-y-1.5">
                    {submission.testResults.map((test, index) => (
                      <li
                        key={test.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-border px-3 py-2 text-sm"
                      >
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
                          {test.executionTimeMs ?? 0} ms
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-brand-500" /> Guided
                feedback
              </CardTitle>
              {submission.analysis && (
                <p className="text-xs text-content-muted">
                  {submission.analysis.aiStatus === "pending" ? "Enhanced local feedback is queued" : submission.analysis.source === "AI" ? "Local AI suggestion" : "Quick rule-based notes"}
                  {submission.analysis.model ? ` · ${submission.analysis.model}` : ""}
                </p>
              )}
            </CardHeader>
            <CardContent>
              {!submission.analysis ? (
                <p className="text-sm text-content-muted">
                  No analysis was stored for this submission.
                </p>
              ) : (
                <div className="space-y-3">
                  <Alert
                    tone={submission.status === "ACCEPTED" ? "success" : "info"}
                  >
                    {submission.analysis.summary}
                  </Alert>
                  {submission.analysis.aiStatus === "pending" && <p role="status" className="text-xs text-content-muted">Enhanced local feedback is still working. Your compiler and judge result are final and ready.</p>}
                  {submission.analysis.aiStatus === "unavailable" && <p className="text-xs text-content-muted">Local AI was unavailable for this run; the quick notes and exact judge result remain saved.</p>}
                  {submission.analysis.aiTruncated && <p className="text-xs text-content-muted">Only the first 12,000 code characters were considered for local feedback.</p>}
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="neutral">
                      Time {submission.analysis.timeComplexity ?? "?"}
                    </Badge>
                    <Badge tone="neutral">
                      Space {submission.analysis.spaceComplexity ?? "?"}
                    </Badge>
                  </div>

                  {issues.length === 0 ? (
                    <p className="text-sm text-content-muted">
                      No specific issues were detected.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {issues.map((issue) => (
                        <li
                          key={issue.id}
                          className="rounded-lg border border-surface-border p-3"
                        >
                          <div className="flex items-center gap-2">
                            <AlertTriangle
                              className={cn(
                                "h-4 w-4",
                                issue.severity === "error"
                                  ? "text-rose-500"
                                  : issue.severity === "warning"
                                    ? "text-amber-500"
                                    : "text-sky-500"
                              )}
                            />
                            <p className="text-sm font-semibold">{issue.title}</p>
                          </div>
                          <p className="mt-1 text-xs text-content-muted">
                            {issue.explanation}
                          </p>
                          <p className="mt-1 text-xs">
                            <span className="font-medium">How to fix: </span>
                            {issue.howToFix}
                          </p>
                          {issue.example && (
                            <pre className="mt-1.5 overflow-x-auto rounded bg-surface-muted p-2 font-mono text-[11px]">
                              {issue.example}
                            </pre>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {submission.analysis.improvedExample && (
                    <div>
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-content-muted">
                        Suggested pattern
                      </p>
                      <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-100">
                        {submission.analysis.improvedExample}
                      </pre>
                    </div>
                  )}

                  <ExplainButton submissionId={submission.id} />
                  <DeleteAnalysisButton submissionId={submission.id} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

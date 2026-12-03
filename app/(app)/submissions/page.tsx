import type { Metadata } from "next";
import Link from "next/link";
import { History, Filter } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { requireUser } from "@/lib/auth/guards";
import { languageLabel } from "@/lib/languages";
import { VERDICT_LABELS } from "@/lib/labels";
import { timeAgo } from "@/lib/utils";
import {
  Badge,
  buttonClasses,
  Card,
  EmptyState,
  PageHeader,
  Select,
} from "@/components/ui";
import { VerdictBadge } from "@/components/verdict-badge";

export const metadata: Metadata = { title: "My Submissions" };
export const dynamic = "force-dynamic";

const STATUSES = [
  "ACCEPTED",
  "WRONG_ANSWER",
  "PARTIAL_SUCCESS",
  "TIME_LIMIT_EXCEEDED",
  "RUNTIME_ERROR",
  "COMPILATION_ERROR",
  "INTERNAL_ERROR",
] as const;

const LANGUAGE_OPTIONS = [
  "PYTHON",
  "CPP",
  "C",
  "JAVA",
  "JAVASCRIPT",
  "CSHARP",
] as const;

interface Submission {
  id: string;
  kind: "RUN" | "SUBMIT";
  language: string;
  status: string;
  passedTests: number;
  totalTests: number;
  score: number;
  createdAt: string;
  problem: { title: string; slug: string } | null;
}

export default async function SubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; language?: string }>;
}) {
  await requireUser("/submissions");
  const params = await searchParams;

  const status = STATUSES.includes(params.status as (typeof STATUSES)[number])
    ? params.status
    : undefined;
  const language = LANGUAGE_OPTIONS.includes(
    params.language as (typeof LANGUAGE_OPTIONS)[number]
  )
    ? params.language
    : undefined;

  const submissions = await serverGet<Submission[]>("/submissions", {
    status,
    language,
    take: 100,
  });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="My Submissions"
        description="Every run and submission is saved so you can revisit your code and feedback."
      />

      <Card className="mb-5 p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-52">
            <label className="mb-1 block text-xs font-medium text-content-muted">
              Verdict
            </label>
            <Select name="status" defaultValue={status ?? ""}>
              <option value="">All verdicts</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {VERDICT_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-52">
            <label className="mb-1 block text-xs font-medium text-content-muted">
              Language
            </label>
            <Select name="language" defaultValue={language ?? ""}>
              <option value="">All languages</option>
              {LANGUAGE_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {languageLabel(value)}
                </option>
              ))}
            </Select>
          </div>
          <button type="submit" className={buttonClasses("primary", "md")}>
            <Filter className="h-4 w-4" /> Filter
          </button>
          <Link href="/submissions" className={buttonClasses("ghost", "md")}>
            Reset
          </Link>
        </form>
      </Card>

      {submissions.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No submissions yet"
          description="Solve a problem or try the code runner, and your history will appear here."
          action={
            <Link href="/problems" className={buttonClasses("primary", "sm")}>
              Browse problems
            </Link>
          }
        />
      ) : (
        <Card className="divide-y divide-surface-border">
          {submissions.map((submission) => (
            <Link
              key={submission.id}
              href={`/submissions/${submission.id}`}
              className="flex flex-col gap-2 p-4 transition hover:bg-surface-muted/60 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {submission.problem?.title ?? "Code runner session"}
                  {submission.kind === "RUN" && (
                    <span className="ml-2 text-xs font-normal text-content-muted">
                      (run only)
                    </span>
                  )}
                </p>
                <p className="text-xs text-content-muted">
                  {languageLabel(submission.language)} ·{" "}
                  {timeAgo(submission.createdAt)} ·{" "}
                  {submission.passedTests}/{submission.totalTests} tests
                </p>
              </div>
              <div className="flex items-center gap-2">
                {submission.score > 0 && (
                  <Badge tone="neutral">{submission.score}%</Badge>
                )}
                <VerdictBadge status={submission.status} />
              </div>
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}

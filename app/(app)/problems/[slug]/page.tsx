import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  ExternalLink,
  Lightbulb,
} from "lucide-react";
import { serverGet, BackendError } from "@/lib/server-api";
import { requireUser } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";
import {
  Badge,
  buttonClasses,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { DIFFICULTY_CLASSES, DIFFICULTY_LABELS } from "@/lib/labels";

export const dynamic = "force-dynamic";

interface Topic {
  id: string;
  slug: string;
  name: string;
}

interface SampleTest {
  id: string;
  input: string;
  expectedOutput: string;
  explanation: string | null;
}

interface Problem {
  id: string;
  slug: string;
  title: string;
  statement: string;
  constraints: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  tags: string[];
  hints: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
  topic: Topic | null;
  testCases: SampleTest[];
}

interface RelatedProblem {
  id: string;
  slug: string;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
}

interface Resource {
  id: string;
  title: string;
  url: string;
  provider: string | null;
  type: string;
}

interface Submission {
  id: string;
  status: string;
}

async function loadProblem(slug: string): Promise<Problem> {
  try {
    return await serverGet<Problem>(`/problems/${slug}`);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const problem = await serverGet<{ title: string }>(`/problems/${slug}`);
    return { title: problem.title };
  } catch {
    return { title: "Problem" };
  }
}

export default async function ProblemDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireUser();
  const { slug } = await params;
  const problem = await loadProblem(slug);

  const [submissions, related, resources] = await Promise.all([
    serverGet<Submission[]>("/submissions", { problem: slug, take: 100 }),
    problem.topic
      ? serverGet<RelatedProblem[]>("/problems", {
          topic: problem.topic.slug,
          take: 5,
        })
      : Promise.resolve([]),
    problem.topic
      ? serverGet<Resource[]>("/resources", {
          topic: problem.topic.slug,
          take: 3,
        })
      : Promise.resolve([]),
  ]);

  const solved = submissions.some(
    (submission) => submission.status === "ACCEPTED"
  );
  const relatedProblems = related
    .filter((item) => item.id !== problem.id)
    .slice(0, 4);

  return (
    <div className="animate-fade-in">
      <div className="mb-4">
        <Link
          href="/problems"
          className="text-sm font-medium text-content-muted hover:text-content"
        >
          ← Practice problems
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                  DIFFICULTY_CLASSES[problem.difficulty]
                )}
              >
                {DIFFICULTY_LABELS[problem.difficulty]}
              </span>
              {problem.topic && <Badge tone="neutral">{problem.topic.name}</Badge>}
              {solved && (
                <Badge tone="success">
                  <CheckCircle2 className="h-3 w-3" /> Solved
                </Badge>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              {problem.title}
            </h1>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-content-muted">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {problem.timeLimitMs} ms limit
              </span>
              <span className="flex items-center gap-1">
                <Cpu className="h-3.5 w-3.5" /> {problem.memoryLimitMb} MB limit
              </span>
              <span className="flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5" /> {problem.testCases.length}{" "}
                sample tests
              </span>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Problem statement</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose-lesson text-sm text-content">
                {problem.statement}
              </div>
              <div className="mt-5">
                <h3 className="mb-1 text-sm font-semibold">Constraints</h3>
                <div className="prose-lesson rounded-lg bg-surface-muted p-3 font-mono text-xs text-content-muted">
                  {problem.constraints}
                </div>
              </div>
            </CardContent>
          </Card>

          {problem.testCases.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Examples</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {problem.testCases.map((test, index) => (
                  <div
                    key={test.id}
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
                          {test.input || "(empty)"}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-medium text-content-muted">
                          Output
                        </p>
                        <pre className="overflow-x-auto rounded bg-surface-muted p-2 font-mono text-xs">
                          {test.expectedOutput}
                        </pre>
                      </div>
                    </div>
                    {test.explanation && (
                      <p className="border-t border-surface-border px-3 py-2 text-xs text-content-muted">
                        {test.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {problem.hints.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-500" /> Hints
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {problem.hints.map((hint, index) => (
                  <details
                    key={index}
                    className="rounded-lg border border-surface-border p-3"
                  >
                    <summary className="cursor-pointer text-sm font-medium">
                      Hint {index + 1}
                    </summary>
                    <p className="mt-2 text-sm text-content-muted">{hint}</p>
                  </details>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="pt-5">
              <Link
                href={`/problems/${problem.slug}/solve`}
                className={buttonClasses("primary", "lg", "w-full")}
              >
                <Code2 className="h-4 w-4" /> Solve this problem
              </Link>
              <p className="mt-2 text-center text-xs text-content-muted">
                {solved
                  ? "You have already solved this. Try optimising it."
                  : "Opens the split-pane editor with sample tests."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tags</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {problem.tags.map((tag) => (
                  <Badge key={tag} tone="neutral">
                    {tag}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {resources.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Related learning</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {resources.map((resource) => (
                  <a
                    key={resource.id}
                    href={resource.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start gap-2 rounded-lg border border-surface-border p-2.5 hover:bg-surface-muted"
                  >
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-content-muted" />
                    <span>
                      <span className="block text-sm font-medium">
                        {resource.title}
                      </span>
                      <span className="text-xs text-content-muted">
                        {resource.provider} · {resource.type.toLowerCase()}
                      </span>
                    </span>
                  </a>
                ))}
              </CardContent>
            </Card>
          )}

          {relatedProblems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Related problems</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {relatedProblems.map((item) => (
                  <Link
                    key={item.id}
                    href={`/problems/${item.slug}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-surface-border p-2.5 text-sm hover:bg-surface-muted"
                  >
                    <span className="truncate">{item.title}</span>
                    <span className="flex items-center gap-1 text-xs text-content-muted">
                      {DIFFICULTY_LABELS[item.difficulty]}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CheckCircle2, Filter, Search, SlidersHorizontal } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { requireUser } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";
import {
  Badge,
  buttonClasses,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from "@/components/ui";
import { DIFFICULTY_CLASSES, DIFFICULTY_LABELS } from "@/lib/labels";

export const metadata: Metadata = { title: "Practice Problems" };
export const dynamic = "force-dynamic";

const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;

interface TopicOption {
  id: string;
  slug: string;
  name: string;
}

interface Problem {
  id: string;
  slug: string;
  title: string;
  statement: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  tags: string[];
  topic: TopicOption | null;
}

interface Submission {
  id: string;
  status: string;
  problem: { slug: string } | null;
}

export default async function ProblemsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; difficulty?: string; topic?: string }>;
}) {
  await requireUser("/problems");
  const params = await searchParams;

  const q = params.q?.trim() ?? "";
  const difficulty = DIFFICULTIES.includes(
    params.difficulty as (typeof DIFFICULTIES)[number]
  )
    ? params.difficulty
    : undefined;
  const topicSlug = params.topic?.trim() || undefined;

  const [topics, problems, submissions] = await Promise.all([
    serverGet<TopicOption[]>("/topics"),
    serverGet<Problem[]>("/problems", {
      search: q || undefined,
      difficulty,
      topic: topicSlug,
      take: 100,
    }),
    serverGet<Submission[]>("/submissions", { take: 100 }),
  ]);

  const solvedSlugs = new Set(
    submissions
      .filter((submission) => submission.status === "ACCEPTED")
      .map((submission) => submission.problem?.slug)
      .filter((slug): slug is string => Boolean(slug))
  );
  const solvedCount = problems.filter((problem) =>
    solvedSlugs.has(problem.slug)
  ).length;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Find a problem worth cracking"
        description="Choose a topic, pick a comfortable level, and build up your problem-solving rhythm."
      />

      <Card className="mb-5 p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[1fr_180px_200px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search by title, statement, or tag…"
              className="pl-9"
            />
          </div>
          <Select name="difficulty" defaultValue={difficulty ?? ""}>
            <option value="">All difficulties</option>
            {DIFFICULTIES.map((level) => (
              <option key={level} value={level}>
                {DIFFICULTY_LABELS[level]}
              </option>
            ))}
          </Select>
          <Select name="topic" defaultValue={topicSlug ?? ""}>
            <option value="">All topics</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.slug}>
                {topic.name}
              </option>
            ))}
          </Select>
          <div className="flex items-center gap-2">
            <button type="submit" className={buttonClasses("primary", "md")}>
              <Filter className="h-4 w-4" /> Filter
            </button>
            <Link href="/problems" className={buttonClasses("ghost", "md")}>
              Reset
            </Link>
          </div>
        </form>
      </Card>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-content-muted">
        <Badge tone="neutral">
          <SlidersHorizontal className="h-3 w-3" /> {problems.length} problems
        </Badge>
        <Badge tone="success">
          <CheckCircle2 className="h-3 w-3" /> {solvedCount} solved
        </Badge>
      </div>

      {problems.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No problems match your filters"
          description="Try a different topic or clear the search to see everything."
          action={
            <Link href="/problems" className={buttonClasses("primary", "sm")}>
              Clear filters
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {problems.map((problem) => {
            const isSolved = solvedSlugs.has(problem.slug);
            return (
              <Link
                key={problem.id}
                href={`/problems/${problem.slug}`}
                className="group rounded-2xl border border-surface-border bg-surface-muted/45 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-300/35 hover:bg-surface-muted hover:shadow-[0_14px_34px_-24px_rgba(255,209,102,0.2)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold leading-snug group-hover:text-brand-link">
                    {problem.title}
                  </h2>
                  {isSolved && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2 py-1 text-[10px] font-bold text-emerald-200" aria-label="Solved">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Solved
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                      DIFFICULTY_CLASSES[problem.difficulty]
                    )}
                  >
                    {DIFFICULTY_LABELS[problem.difficulty]}
                  </span>
                  {problem.topic && (
                    <Badge tone="neutral">{problem.topic.name}</Badge>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-content-muted">
                  {problem.statement.replace(/\n+/g, " ")}
                </p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {problem.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-surface-muted px-1.5 py-0.5 text-[11px] text-content-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

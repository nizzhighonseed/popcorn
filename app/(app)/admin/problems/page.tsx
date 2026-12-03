import type { Metadata } from "next";
import Link from "next/link";
import { Layers, Pencil, Plus } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { requireAdmin } from "@/lib/auth/guards";
import { DIFFICULTY_LABELS } from "@/lib/labels";
import { Badge, buttonClasses, Card, EmptyState, PageHeader } from "@/components/ui";
import { PublishToggle } from "@/components/admin/publish-toggle";
import { DeleteButton } from "@/components/admin/delete-button";

export const metadata: Metadata = { title: "Admin · Problems" };
export const dynamic = "force-dynamic";

interface AdminProblem {
  id: string;
  slug: string;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  isPublished: boolean;
  topic: { name: string } | null;
  testCaseCount: number;
  submissionCount: number;
}

export default async function AdminProblemsPage() {
  await requireAdmin();
  const problems = await serverGet<AdminProblem[]>("/admin/problems");

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Problems"
        description="Create, edit, publish, or remove practice problems."
        actions={
          <Link
            href="/admin/problems/new"
            className={buttonClasses("primary", "md")}
          >
            <Plus className="h-4 w-4" /> New problem
          </Link>
        }
      />

      {problems.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="No problems yet"
          description="Create your first problem to get started."
          action={
            <Link
              href="/admin/problems/new"
              className={buttonClasses("primary", "sm")}
            >
              Create problem
            </Link>
          }
        />
      ) : (
        <Card className="divide-y divide-surface-border">
          {problems.map((problem) => (
            <div
              key={problem.id}
              className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/problems/${problem.slug}`}
                    className="truncate font-medium hover:text-brand-link"
                  >
                    {problem.title}
                  </Link>
                  <Badge
                    tone={
                      problem.difficulty === "EASY"
                        ? "success"
                        : problem.difficulty === "MEDIUM"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {DIFFICULTY_LABELS[problem.difficulty]}
                  </Badge>
                  {!problem.isPublished && <Badge tone="neutral">Draft</Badge>}
                </div>
                <p className="text-xs text-content-muted">
                  {problem.slug} · {problem.topic?.name ?? "Unassigned"} ·{" "}
                  {problem.testCaseCount} tests · {problem.submissionCount}{" "}
                  submissions
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/problems/${problem.id}/edit`}
                  className={buttonClasses("outline", "sm")}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
                <PublishToggle
                  problemId={problem.id}
                  isPublished={problem.isPublished}
                />
                <DeleteButton
                  url={`/api/admin/problems/${problem.id}`}
                  confirmMessage={`Delete "${problem.title}"? This also removes its test cases, submissions and recommendations.`}
                />
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

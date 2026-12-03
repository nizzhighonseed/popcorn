import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  FileWarning,
  Layers,
  ListChecks,
  Plus,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminStats } from "@/lib/stats";
import { serverGet } from "@/lib/server-api";
import { DIFFICULTY_LABELS } from "@/lib/labels";
import { ActivityChart } from "@/components/activity-chart";
import { StatCard } from "@/components/stat-card";
import { LocalAIStatusCard } from "@/components/admin/local-ai-status";
import {
  Badge,
  buttonClasses,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  ProgressBar,
} from "@/components/ui";

export const metadata: Metadata = { title: "Admin Overview" };
export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdmin();
  const stats = await getAdminStats();
  const openReports = await countOpenReports();

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Admin overview"
        description="Class-wide health, engagement, and the topics students struggle with."
        actions={
          <>
            <Link
              href="/admin/problems/new"
              className={buttonClasses("primary", "md")}
            >
              <Plus className="h-4 w-4" /> New problem
            </Link>
            <Link
              href="/admin/resources"
              className={buttonClasses("outline", "md")}
            >
              <BookOpen className="h-4 w-4" /> Resources
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<Users className="h-4 w-4" />}
          label="Students"
          value={stats.totalStudents}
          hint={`${stats.activeUsersLast7Days} active this week`}
        />
        <StatCard
          icon={<Layers className="h-4 w-4" />}
          label="Problems"
          value={stats.totalProblems}
          hint="Across all difficulties"
        />
        <StatCard
          icon={<ListChecks className="h-4 w-4" />}
          label="Submissions"
          value={stats.totalSubmissions}
          hint={`${stats.acceptedSubmissions} accepted`}
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Class accuracy"
          value={`${stats.classAccuracy}%`}
          hint="All-time acceptance"
        />
      </div>

      <LocalAIStatusCard />

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Class activity</CardTitle>
                <p className="text-sm text-content-muted">
                  Submissions over the last 14 days
                </p>
              </div>
              <Badge tone="brand">
                <Activity className="h-3 w-3" /> live
              </Badge>
            </CardHeader>
            <CardContent>
              <ActivityChart points={stats.activity} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Submission volume by difficulty</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats.difficultyBreakdown.map((row) => {
                const rate = row.submissions
                  ? Math.round((row.accepted / row.submissions) * 100)
                  : 0;
                return (
                  <div key={row.difficulty}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {DIFFICULTY_LABELS[
                          row.difficulty as keyof typeof DIFFICULTY_LABELS
                        ] ?? row.difficulty}
                      </span>
                      <span className="text-content-muted">
                        {row.accepted}/{row.submissions} accepted · {rate}%
                      </span>
                    </div>
                    <ProgressBar
                      value={rate}
                      tone={
                        row.difficulty === "HARD"
                          ? "danger"
                          : row.difficulty === "MEDIUM"
                            ? "warning"
                            : "success"
                      }
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Most attempted problems</CardTitle>
            </CardHeader>
            <CardContent>
              {stats.problemEngagement.length === 0 ? (
                <p className="text-sm text-content-muted">No submissions yet.</p>
              ) : (
                <ul className="divide-y divide-surface-border">
                  {stats.problemEngagement.map((problem) => (
                    <li
                      key={problem.slug}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <Link
                        href={`/problems/${problem.slug}`}
                        className="truncate text-sm font-medium hover:text-brand-link"
                      >
                        {problem.title}
                      </Link>
                      <span className="flex items-center gap-2 text-xs text-content-muted">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        {problem.accepted}/{problem.submissions}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-amber-500" /> Class weak topics
              </CardTitle>
              <p className="text-sm text-content-muted">
                Aggregated recurring mistakes across students.
              </p>
            </CardHeader>
            <CardContent>
              {stats.topWeakTopics.length === 0 ? (
                <p className="text-sm text-content-muted">
                  No recurring mistakes recorded yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {stats.topWeakTopics.map((topic) => (
                    <Badge key={topic.category} tone="warning">
                      {topic.label} · {topic.total}×
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick links</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Link
                href="/admin/users"
                className={buttonClasses("secondary", "md", "justify-start")}
              >
                <Users className="h-4 w-4" /> Manage users
              </Link>
              <Link
                href="/admin/problems"
                className={buttonClasses("secondary", "md", "justify-start")}
              >
                <Layers className="h-4 w-4" /> Manage problems
              </Link>
              <Link
                href="/admin/resources"
                className={buttonClasses("secondary", "md", "justify-start")}
              >
                <BookOpen className="h-4 w-4" /> Manage resources
              </Link>
              <Link
                href="/admin/reports"
                className={buttonClasses("secondary", "md", "justify-start")}
              >
                <FileWarning className="h-4 w-4" /> Reports
                {openReports > 0 && (
                  <Badge tone="danger" className="ml-auto">
                    {openReports}
                  </Badge>
                )}
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

async function countOpenReports() {
  const reports = await serverGet<unknown[]>("/admin/reports", {
    status: "OPEN",
  });
  return reports.length;
}

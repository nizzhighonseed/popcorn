import type { Metadata } from "next";
import { FileWarning } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { requireAdmin } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/utils";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Select,
} from "@/components/ui";
import { ReportActions } from "@/components/admin/report-actions";

export const metadata: Metadata = { title: "Admin · Reports" };
export const dynamic = "force-dynamic";

type ReportStatus = "OPEN" | "REVIEWING" | "RESOLVED" | "DISMISSED";

const STATUSES = ["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"] as const;

const STATUS_TONE = {
  OPEN: "danger",
  REVIEWING: "warning",
  RESOLVED: "success",
  DISMISSED: "neutral",
} as const;

interface Report {
  id: string;
  targetType: string;
  targetId: string | null;
  reason: string;
  status: ReportStatus;
  createdAt: string;
  reporter: { name: string; email: string } | null;
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const status = STATUSES.includes(params.status as (typeof STATUSES)[number])
    ? (params.status as ReportStatus)
    : undefined;

  const reports = await serverGet<Report[]>("/admin/reports", { status });

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Reports"
        description="Content and problem reports submitted by students."
      />

      <Card className="mb-5 p-4">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <label className="mb-1 block text-xs font-medium text-content-muted">
              Status
            </label>
            <Select name="status" defaultValue={status ?? ""}>
              <option value="">All</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-bold text-[#172033] hover:bg-brand-400"
          >
            Filter
          </button>
        </form>
      </Card>

      {reports.length === 0 ? (
        <EmptyState
          icon={<FileWarning className="h-6 w-6" />}
          title="No reports"
          description="Nothing has been reported yet. That is a good sign!"
        />
      ) : (
        <Card className="divide-y divide-surface-border">
          {reports.map((report) => (
            <div
              key={report.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={STATUS_TONE[report.status]}>
                    {report.status}
                  </Badge>
                  <Badge tone="neutral">{report.targetType}</Badge>
                  {report.targetId && (
                    <span className="text-xs text-content-muted">
                      {report.targetId}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm">{report.reason}</p>
                <p className="text-xs text-content-muted">
                  {report.reporter
                    ? `${report.reporter.name} (${report.reporter.email})`
                    : "Anonymous"}{" "}
                  · {formatDateTime(report.createdAt)}
                </p>
              </div>
              <ReportActions reportId={report.id} status={report.status} />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

import type { ActivityPoint } from "@/lib/stats";

export function ActivityChart({ points }: { points: ActivityPoint[] }) {
  const max = Math.max(1, ...points.map((p) => p.submissions));

  return (
    <div>
      <div className="flex h-40 items-end gap-1.5">
        {points.map((point) => {
          const height = (point.submissions / max) * 100;
          const acceptedHeight =
            point.submissions > 0
              ? (point.accepted / point.submissions) * height
              : 0;
          const label = new Date(`${point.date}T00:00:00`).toLocaleDateString(
            undefined,
            { month: "short", day: "numeric" }
          );
          return (
            <div
              key={point.date}
              className="group relative flex h-full flex-1 flex-col justify-end"
              title={`${label}: ${point.submissions} submission${
                point.submissions === 1 ? "" : "s"
              }, ${point.accepted} accepted`}
            >
              <div
                className="relative w-full rounded-t bg-brand-200 dark:bg-brand-500/30"
                style={{ height: `${Math.max(height, point.submissions ? 6 : 0)}%` }}
              >
                <div
                  className="absolute bottom-0 w-full rounded-t bg-brand-500"
                  style={{ height: `${acceptedHeight}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-content-muted">
        <span>
          {new Date(`${points[0]?.date}T00:00:00`).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
        </span>
        <span>Today</span>
      </div>
      <div className="mt-3 flex items-center gap-4 text-xs text-content-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-brand-500" /> Accepted
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-brand-200 dark:bg-brand-500/30" />{" "}
          Other submissions
        </span>
      </div>
    </div>
  );
}

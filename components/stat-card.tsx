import type { ReactNode } from "react";
import { Card } from "@/components/ui";

export function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <Card className="p-5 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wide text-content-muted">{label}</p>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-300/15 bg-brand-500/10 text-brand-300">
          {icon}
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-content-muted">{hint}</p>}
    </Card>
  );
}

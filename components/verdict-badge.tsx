import { Badge } from "@/components/ui";
import { VERDICT_LABELS } from "@/lib/labels";

const TONE: Record<string, "success" | "danger" | "warning" | "info" | "neutral"> = {
  ACCEPTED: "success",
  PARTIAL_SUCCESS: "info",
  WRONG_ANSWER: "danger",
  RUNTIME_ERROR: "danger",
  COMPILATION_ERROR: "danger",
  TIME_LIMIT_EXCEEDED: "warning",
  INTERNAL_ERROR: "neutral",
  QUEUED: "neutral",
  RUNNING: "info",
};

export function VerdictBadge({ status }: { status: string }) {
  return (
    <Badge tone={TONE[status] ?? "neutral"}>
      {VERDICT_LABELS[status as keyof typeof VERDICT_LABELS] ?? status}
    </Badge>
  );
}

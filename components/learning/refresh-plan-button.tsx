"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";

export function RefreshPlanButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/recommendations", { method: "POST" });
      const data = await response.json();
      if (response.ok) {
        setMessage(
          data.created > 0
            ? `Added ${data.created} new suggestion${data.created === 1 ? "" : "s"}.`
            : "Your plan is already up to date."
        );
        router.refresh();
      } else {
        setMessage(data.error ?? "Could not refresh the plan right now.");
      }
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" size="sm" onClick={refresh} loading={loading}>
        {!loading && <RefreshCw className="h-4 w-4" />} Refresh plan
      </Button>
      {message && (
        <span className="text-xs text-content-muted">{message}</span>
      )}
    </div>
  );
}

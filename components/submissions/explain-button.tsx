"use client";

import { useState } from "react";
import { Lightbulb, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";

export function ExplainButton({
  submissionId,
  issueId,
  label = "Explain in detail",
}: {
  submissionId: string;
  issueId?: string;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);

  async function poll(jobId: string) {
    for (let attempt = 0; attempt < 45; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 2_000));
      try {
        const response = await fetch(`/api/analyze/explain/${jobId}`, { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { explanation: string; source: string; aiStatus: "pending" | "ready" | "unavailable" };
        setText(result.explanation);
        setSource(result.source);
        if (result.aiStatus !== "pending") {
          setPending(false);
          return;
        }
      } catch {
        return;
      }
    }
    setPending(false);
  }

  async function explain() {
    setLoading(true);
    setText(null);
    setSource(null);
    try {
      const response = await fetch("/api/analyze/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, issueId }),
      });
      const data = await response.json() as { explanation?: string; source?: string; jobId?: string; aiStatus?: "pending" | "ready" | "unavailable"; error?: string };
      if (!response.ok) {
        setText(data.error ?? "Could not load an explanation.");
        return;
      }
      setText(data.explanation ?? "A detailed explanation is not available right now.");
      setSource(data.source ?? "HEURISTIC");
      if (data.jobId && data.aiStatus === "pending") {
        setPending(true);
        void poll(data.jobId);
      }
    } catch {
      setText("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button type="button" variant="outline" size="sm" onClick={explain} loading={loading} title="Request a more detailed explanation from the local model">
        {!loading && <Lightbulb className="h-3.5 w-3.5" />} {label}
      </Button>
      {text && (
        <div className="mt-2 rounded-xl border border-brand-300/20 bg-brand-500/[0.07] p-3 text-sm text-content">
          <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-brand-200">
            {pending && <Loader2 className="h-3 w-3 animate-spin" />}
            {pending ? "Local model is preparing more detail" : source === "AI" ? "Local model · suggestion" : "Quick explanation · local model unavailable"}
          </p>
          {text}
        </div>
      )}
      {loading && <span className="mt-1 flex items-center gap-1 text-xs text-content-muted"><Loader2 className="h-3 w-3 animate-spin" /> Queuing a private local explanation…</span>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";

export function DeleteAnalysisButton({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm("Delete the saved feedback for this submission? The code and judge results will remain.")) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/submissions/${submissionId}/analysis`, { method: "DELETE" });
      if (!response.ok) throw new Error("Couldn’t delete the saved feedback. Please try again.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn’t delete the saved feedback.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Button type="button" size="sm" variant="ghost" onClick={remove} loading={loading} title="Delete saved analysis; source code and judge output remain" className="text-content-muted hover:text-coral-300">
        {!loading && <Trash2 className="h-3.5 w-3.5" />} Delete saved feedback
      </Button>
      {loading && <span className="sr-only"><Loader2 className="h-3 w-3 animate-spin" /> Deleting feedback</span>}
      {error && <p role="alert" className="mt-1 text-xs text-coral-300">{error}</p>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui";

export function RecommendationActions({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState<"COMPLETED" | "DISMISSED" | null>(null);

  async function update(status: "COMPLETED" | "DISMISSED") {
    setPending(status);
    try {
      await fetch(`/api/recommendations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      router.refresh();
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button
        size="sm"
        variant="outline"
        onClick={() => update("COMPLETED")}
        loading={pending === "COMPLETED"}
        title="Mark as completed"
      >
        {pending !== "COMPLETED" && <Check className="h-3.5 w-3.5" />}
        Done
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => update("DISMISSED")}
        loading={pending === "DISMISSED"}
        title="Dismiss this suggestion"
      >
        {pending !== "DISMISSED" && <X className="h-3.5 w-3.5" />}
      </Button>
    </div>
  );
}

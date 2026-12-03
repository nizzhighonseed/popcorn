"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui";

export function PublishToggle({
  problemId,
  isPublished,
}: {
  problemId: string;
  isPublished: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setError(null);
    const response = await fetch(`/api/admin/problems/${problemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !isPublished }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Unable to update");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant={isPublished ? "outline" : "secondary"}
        size="sm"
        onClick={toggle}
        loading={isPending}
      >
        {isPublished ? (
          <EyeOff className="h-3.5 w-3.5" />
        ) : (
          <Eye className="h-3.5 w-3.5" />
        )}
        {isPublished ? "Unpublish" : "Publish"}
      </Button>
      {error && <span className="text-xs text-rose-500">{error}</span>}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";

export function DeleteButton({
  url,
  confirmMessage,
  redirectTo,
}: {
  url: string;
  confirmMessage: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm(confirmMessage)) return;
    setError(null);
    const response = await fetch(url, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Unable to delete");
      return;
    }
    startTransition(() => {
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        size="sm"
        className="text-rose-500 hover:text-rose-600"
        onClick={remove}
        loading={isPending}
      >
        <Trash2 className="h-3.5 w-3.5" /> Delete
      </Button>
      {error && <span className="text-xs text-rose-500">{error}</span>}
    </div>
  );
}

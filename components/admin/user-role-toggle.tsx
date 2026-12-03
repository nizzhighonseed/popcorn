"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Shield, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui";

type Role = "STUDENT" | "ADMIN";

export function UserRoleToggle({
  userId,
  role,
  isSelf,
}: {
  userId: string;
  role: Role;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const isAdmin = role === "ADMIN";

  async function toggle() {
    setError(null);
    const response = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: isAdmin ? "STUDENT" : "ADMIN" }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Unable to change role");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant={isAdmin ? "outline" : "secondary"}
        size="sm"
        onClick={toggle}
        loading={isPending}
        disabled={isSelf}
        title={isSelf ? "You cannot change your own role" : undefined}
      >
        {isAdmin ? (
          <ShieldOff className="h-3.5 w-3.5" />
        ) : (
          <Shield className="h-3.5 w-3.5" />
        )}
        {isSelf ? "You" : isAdmin ? "Demote" : "Make admin"}
      </Button>
      {error && <span className="text-xs text-rose-500">{error}</span>}
    </div>
  );
}

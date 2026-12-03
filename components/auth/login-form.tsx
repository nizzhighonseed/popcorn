"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button, Input, Label } from "@/components/ui";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Unable to sign in");
        return;
      }
      router.push(next || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role: "student" | "admin") {
    setEmail(role === "student" ? "student@codementor.dev" : "admin@codementor.dev");
    setPassword(role === "student" ? "Student@12345" : "Admin@12345");
    setError(null);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-sm text-content-muted">
        Sign in to continue practising.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@college.edu"
          />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
        </div>
        <Button type="submit" className="w-full" loading={loading}>
          Sign in
        </Button>
      </form>

      <div className="mt-4 rounded-lg border border-surface-border bg-surface-muted/50 p-3 text-xs text-content-muted">
        <p className="font-medium text-content">Demo accounts</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fillDemo("student")}
            className="rounded-md border border-surface-border px-2 py-1 hover:bg-surface"
          >
            Student
          </button>
          <button
            type="button"
            onClick={() => fillDemo("admin")}
            className="rounded-md border border-surface-border px-2 py-1 hover:bg-surface"
          >
            Admin
          </button>
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-content-muted">
        New here?{" "}
        <Link href="/register" className="font-medium text-brand-link hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

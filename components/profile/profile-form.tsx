"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LANGUAGES } from "@/lib/languages";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Textarea,
} from "@/components/ui";
import { cn } from "@/lib/utils";

export function ProfileForm({
  initial,
}: {
  initial: {
    name: string;
    email: string;
    department: string | null;
    batch: string | null;
    bio: string | null;
    preferredLanguages: string[];
  };
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: initial.name,
    department: initial.department ?? "",
    batch: initial.batch ?? "",
    bio: initial.bio ?? "",
  });
  const [languages, setLanguages] = useState<string[]>(
    initial.preferredLanguages
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(
    null
  );

  function toggleLanguage(code: string) {
    setLanguages((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, preferredLanguages: languages }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage({ tone: "danger", text: data.error ?? "Could not save changes" });
        return;
      }
      setMessage({ tone: "success", text: "Profile updated." });
      router.refresh();
    } catch {
      setMessage({ tone: "danger", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile details</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          {message && <Alert tone={message.tone}>{message.text}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, name: event.target.value }))
                }
                required
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={initial.email} disabled />
            </div>
            <div>
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                value={form.department}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, department: event.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="batch">Batch / year</Label>
              <Input
                id="batch"
                value={form.batch}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, batch: event.target.value }))
                }
              />
            </div>
          </div>
          <div>
            <Label htmlFor="bio">About you</Label>
            <Textarea
              id="bio"
              rows={3}
              maxLength={500}
              value={form.bio}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, bio: event.target.value }))
              }
              placeholder="What are you learning right now?"
            />
          </div>
          <div>
            <Label>Preferred languages</Label>
            <div className="flex flex-wrap gap-2">
              {LANGUAGES.map((language) => {
                const active = languages.includes(language.code);
                return (
                  <button
                    key={language.code}
                    type="button"
                    onClick={() => toggleLanguage(language.code)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-sm transition",
                      active
                        ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
                        : "border-surface-border text-content-muted hover:bg-surface-muted"
                    )}
                  >
                    {language.label}
                  </button>
                );
              })}
            </div>
          </div>
          <Button type="submit" loading={loading}>
            Save changes
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

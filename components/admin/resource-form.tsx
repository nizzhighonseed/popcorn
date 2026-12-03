"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import {
  Alert,
  Button,
  Input,
  Label,
  Select,
  Textarea,
} from "@/components/ui";

export interface TopicOption {
  slug: string;
  name: string;
}

const TYPES = ["VIDEO", "ARTICLE", "NOTES", "PRACTICE"] as const;

export function ResourceForm({ topics }: { topics: TopicOption[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      title: String(data.get("title") ?? "").trim(),
      type: String(data.get("type") ?? "ARTICLE"),
      url: String(data.get("url") ?? "").trim(),
      provider: String(data.get("provider") ?? "").trim() || undefined,
      description: String(data.get("description") ?? "").trim(),
      topicSlug: String(data.get("topicSlug") ?? "").trim() || undefined,
      difficulty: String(data.get("difficulty") ?? "EASY"),
    };

    const response = await fetch("/api/admin/resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error ?? "Unable to create resource");
      return;
    }

    form.reset();
    setSuccess(true);
    startTransition(() => router.refresh());
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {success && (
        <Alert tone="success">Resource added and ready to recommend.</Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" required maxLength={160} />
        </div>
        <div>
          <Label htmlFor="url">URL</Label>
          <Input id="url" name="url" type="url" required />
        </div>
        <div>
          <Label htmlFor="type">Type</Label>
          <Select id="type" name="type" defaultValue="ARTICLE">
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="provider">Provider (optional)</Label>
          <Input id="provider" name="provider" placeholder="e.g. freeCodeCamp" />
        </div>
        <div>
          <Label htmlFor="topicSlug">Topic</Label>
          <Select id="topicSlug" name="topicSlug" defaultValue="">
            <option value="">General</option>
            {topics.map((topic) => (
              <option key={topic.slug} value={topic.slug}>
                {topic.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="difficulty">Difficulty</Label>
          <Select id="difficulty" name="difficulty" defaultValue="EASY">
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          rows={2}
          required
          minLength={5}
          placeholder="What will a student learn from this?"
        />
      </div>

      <Button type="submit" loading={isPending}>
        <Plus className="h-4 w-4" /> Add resource
      </Button>
    </form>
  );
}

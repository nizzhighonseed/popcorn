"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Textarea,
} from "@/components/ui";
import type { TopicOption } from "@/components/admin/resource-form";

export interface ProblemTestCaseValue {
  input: string;
  expectedOutput: string;
  isSample: boolean;
  explanation?: string | null;
}

export interface ProblemFormValues {
  id?: string;
  title: string;
  slug: string;
  statement: string;
  constraints: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  topicSlug: string;
  tags: string[];
  hints: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
  isPublished: boolean;
  starterPython: string;
  testCases: ProblemTestCaseValue[];
}

const SAMPLE_TESTS = `[
  { "input": "2 3\\n", "expectedOutput": "5", "isSample": true, "explanation": "2 + 3 = 5" }
]`;

export function ProblemForm({
  mode,
  topics,
  initial,
}: {
  mode: "create" | "edit";
  topics: TopicOption[];
  initial?: ProblemFormValues;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [testsJson, setTestsJson] = useState(
    initial
      ? JSON.stringify(
          initial.testCases.map((test) => ({
            input: test.input,
            expectedOutput: test.expectedOutput,
            isSample: test.isSample,
            explanation: test.explanation ?? undefined,
          })),
          null,
          2
        )
      : SAMPLE_TESTS
  );

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    let testCases: unknown;
    try {
      testCases = JSON.parse(testsJson);
    } catch {
      setError("Test cases must be valid JSON.");
      return;
    }
    if (!Array.isArray(testCases) || testCases.length === 0) {
      setError("Provide at least one test case as a JSON array.");
      return;
    }

    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      title: String(data.get("title") ?? "").trim(),
      slug: String(data.get("slug") ?? "").trim(),
      statement: String(data.get("statement") ?? "").trim(),
      constraints: String(data.get("constraints") ?? "").trim(),
      difficulty: String(data.get("difficulty") ?? "EASY"),
      topicSlug: String(data.get("topicSlug") ?? "").trim() || undefined,
      tags: String(data.get("tags") ?? "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      hints: String(data.get("hints") ?? "")
        .split("\n")
        .map((hint) => hint.trim())
        .filter(Boolean),
      timeLimitMs: Number(data.get("timeLimitMs") ?? 2000),
      memoryLimitMb: Number(data.get("memoryLimitMb") ?? 256),
      isPublished: data.get("isPublished") === "on",
      starterPython: String(data.get("starterPython") ?? "").trim() || undefined,
      testCases: (testCases as Record<string, unknown>[]).map((test) => ({
        input: String(test.input ?? ""),
        expectedOutput: String(test.expectedOutput ?? ""),
        isSample: Boolean(test.isSample),
        explanation: test.explanation ? String(test.explanation) : undefined,
      })),
    };

    const url =
      mode === "edit" && initial?.id
        ? `/api/admin/problems/${initial.id}`
        : "/api/admin/problems";
    const response = await fetch(url, {
      method: mode === "edit" ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error ?? "Unable to save problem");
      return;
    }

    if (mode === "create") {
      router.push("/admin/problems");
      router.refresh();
    } else {
      setSuccess("Problem saved.");
      startTransition(() => router.refresh());
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Problem details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                name="title"
                required
                minLength={3}
                defaultValue={initial?.title}
              />
            </div>
            <div>
              <Label htmlFor="slug">Slug</Label>
              <Input
                id="slug"
                name="slug"
                required
                pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                defaultValue={initial?.slug}
                placeholder="two-sum-indices"
              />
              <p className="mt-1 text-xs text-content-muted">
                Lowercase letters, numbers and hyphens.
              </p>
            </div>
            <div>
              <Label htmlFor="difficulty">Difficulty</Label>
              <Select
                id="difficulty"
                name="difficulty"
                defaultValue={initial?.difficulty ?? "EASY"}
              >
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="topicSlug">Topic</Label>
              <Select
                id="topicSlug"
                name="topicSlug"
                defaultValue={initial?.topicSlug ?? ""}
              >
                <option value="">Unassigned</option>
                {topics.map((topic) => (
                  <option key={topic.slug} value={topic.slug}>
                    {topic.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tags">Tags (comma separated)</Label>
              <Input
                id="tags"
                name="tags"
                defaultValue={initial?.tags.join(", ")}
                placeholder="arrays, hash-map"
              />
            </div>
            <div>
              <Label htmlFor="timeLimitMs">Time limit (ms)</Label>
              <Input
                id="timeLimitMs"
                name="timeLimitMs"
                type="number"
                min={500}
                max={15000}
                step={100}
                defaultValue={initial?.timeLimitMs ?? 2000}
              />
            </div>
            <div>
              <Label htmlFor="memoryLimitMb">Memory limit (MB)</Label>
              <Input
                id="memoryLimitMb"
                name="memoryLimitMb"
                type="number"
                min={64}
                max={1024}
                step={16}
                defaultValue={initial?.memoryLimitMb ?? 256}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="statement">Statement</Label>
            <Textarea
              id="statement"
              name="statement"
              rows={8}
              required
              minLength={10}
              defaultValue={initial?.statement}
            />
          </div>
          <div>
            <Label htmlFor="constraints">Constraints</Label>
            <Textarea
              id="constraints"
              name="constraints"
              rows={3}
              defaultValue={initial?.constraints}
              placeholder="1 ≤ n ≤ 10^5"
            />
          </div>
          <div>
            <Label htmlFor="hints">Hints (one per line)</Label>
            <Textarea
              id="hints"
              name="hints"
              rows={3}
              defaultValue={initial?.hints.join("\n")}
            />
          </div>
          <div>
            <Label htmlFor="starterPython">Python starter code</Label>
            <Textarea
              id="starterPython"
              name="starterPython"
              rows={8}
              className="font-mono text-xs"
              defaultValue={initial?.starterPython}
              placeholder={"nums = list(map(int, input().split()))\n# TODO"}
            />
            <p className="mt-1 text-xs text-content-muted">
              Other languages fall back to a neutral template that asks students
              to read input and print output.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isPublished"
              defaultChecked={initial?.isPublished ?? true}
              className="h-4 w-4 accent-brand-600"
            />
            Published (visible to students)
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Test cases</CardTitle>
          <p className="text-sm text-content-muted">
            Sample tests are shown to students; hidden tests are used for
            judging only and never exposed through the API.
          </p>
        </CardHeader>
        <CardContent>
          <Label htmlFor="tests">Test cases (JSON array)</Label>
          <Textarea
            id="tests"
            rows={14}
            className="font-mono text-xs"
            value={testsJson}
            onChange={(event) => setTestsJson(event.target.value)}
            spellCheck={false}
          />
          <p className="mt-1 text-xs text-content-muted">
            {`Each item: { "input": "...", "expectedOutput": "...", "isSample": true, "explanation": "..." }`}
          </p>
        </CardContent>
      </Card>

      <Button type="submit" loading={isPending}>
        <Save className="h-4 w-4" />
        {mode === "create" ? "Create problem" : "Save changes"}
      </Button>
    </form>
  );
}

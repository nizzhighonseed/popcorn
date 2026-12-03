import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { serverGet, BackendError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui";
import {
  ProblemForm,
  type ProblemFormValues,
} from "@/components/admin/problem-form";

export const metadata: Metadata = { title: "Admin · Edit problem" };
export const dynamic = "force-dynamic";

interface AdminProblemDetail {
  id: string;
  title: string;
  slug: string;
  statement: string;
  constraints: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  topic: { slug: string } | null;
  tags: string[];
  hints: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
  isPublished: boolean;
  starterCode: Record<string, unknown>;
  testCases: {
    input: string;
    expectedOutput: string;
    isSample: boolean;
    explanation: string | null;
  }[];
}

export default async function EditProblemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  let problem: AdminProblemDetail;
  try {
    problem = await serverGet<AdminProblemDetail>(`/admin/problems/${id}`);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) notFound();
    throw error;
  }
  const topics = await serverGet<{ slug: string; name: string }[]>("/topics");

  const starter = (problem.starterCode ?? {}) as Record<string, unknown>;
  const initial: ProblemFormValues = {
    id: problem.id,
    title: problem.title,
    slug: problem.slug,
    statement: problem.statement,
    constraints: problem.constraints,
    difficulty: problem.difficulty,
    topicSlug: problem.topic?.slug ?? "",
    tags: problem.tags,
    hints: problem.hints,
    timeLimitMs: problem.timeLimitMs,
    memoryLimitMb: problem.memoryLimitMb,
    isPublished: problem.isPublished,
    starterPython:
      typeof starter.PYTHON === "string" ? starter.PYTHON : "",
    testCases: problem.testCases.map((test) => ({
      input: test.input,
      expectedOutput: test.expectedOutput,
      isSample: test.isSample,
      explanation: test.explanation,
    })),
  };

  return (
    <div className="animate-fade-in">
      <Link
        href="/admin/problems"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-content-muted hover:text-content"
      >
        <ArrowLeft className="h-4 w-4" /> All problems
      </Link>
      <PageHeader
        title="Edit problem"
        description={problem.title}
      />
      <ProblemForm mode="edit" topics={topics} initial={initial} />
    </div>
  );
}

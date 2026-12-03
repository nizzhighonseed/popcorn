import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverGet, BackendError } from "@/lib/server-api";
import { requireUser } from "@/lib/auth/guards";
import { CodeWorkspace } from "@/components/workspace/code-workspace";

export const dynamic = "force-dynamic";

interface ProblemDetail {
  slug: string;
  title: string;
  statement: string;
  constraints: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  hints: string[];
  tags: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
  topic: { name: string } | null;
  starterCode: Record<string, string>;
  testCases: {
    id: string;
    input: string;
    expectedOutput: string;
    explanation: string | null;
  }[];
}

async function loadProblem(slug: string): Promise<ProblemDetail> {
  try {
    return await serverGet<ProblemDetail>(`/problems/${slug}`);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const problem = await serverGet<{ title: string }>(`/problems/${slug}`);
    return { title: `Solve · ${problem.title}` };
  } catch {
    return { title: "Solve" };
  }
}

export default async function SolvePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireUser();
  const { slug } = await params;
  const problem = await loadProblem(slug);

  return (
    <CodeWorkspace
      initialLanguage={
        (user.preferredLanguages[0] as
          | "C"
          | "CPP"
          | "JAVA"
          | "PYTHON"
          | "JAVASCRIPT"
          | "CSHARP"
          | undefined) ?? undefined
      }
      problem={{
        slug: problem.slug,
        title: problem.title,
        statement: problem.statement,
        constraints: problem.constraints,
        difficulty: problem.difficulty,
        hints: problem.hints,
        tags: problem.tags,
        timeLimitMs: problem.timeLimitMs,
        memoryLimitMb: problem.memoryLimitMb,
        topicName: problem.topic?.name,
        starterCode: problem.starterCode,
        samples: problem.testCases.map((test) => ({
          id: test.id,
          input: test.input,
          expectedOutput: test.expectedOutput,
          explanation: test.explanation,
        })),
      }}
    />
  );
}

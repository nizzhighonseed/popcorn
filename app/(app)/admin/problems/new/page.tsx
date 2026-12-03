import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { requireAdmin } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui";
import { ProblemForm } from "@/components/admin/problem-form";

export const metadata: Metadata = { title: "Admin · New problem" };
export const dynamic = "force-dynamic";

export default async function NewProblemPage() {
  await requireAdmin();
  const topics = await serverGet<{ slug: string; name: string }[]>("/topics");

  return (
    <div className="animate-fade-in">
      <Link
        href="/admin/problems"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-content-muted hover:text-content"
      >
        <ArrowLeft className="h-4 w-4" /> All problems
      </Link>
      <PageHeader
        title="New problem"
        description="Write the statement, starter code and test cases. Sample tests are shown to students."
      />
      <ProblemForm mode="create" topics={topics} />
    </div>
  );
}

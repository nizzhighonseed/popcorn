import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { CodeWorkspace } from "@/components/workspace/code-workspace";

export const metadata: Metadata = { title: "Code Runner" };
export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
  const user = await requireUser("/workspace");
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
    />
  );
}

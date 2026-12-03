import type { Metadata } from "next";
import { BookOpen, ExternalLink } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { requireAdmin } from "@/lib/auth/guards";
import { Badge, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { ResourceForm } from "@/components/admin/resource-form";
import { DeleteButton } from "@/components/admin/delete-button";

export const metadata: Metadata = { title: "Admin · Resources" };
export const dynamic = "force-dynamic";

const TYPE_TONE = {
  VIDEO: "info",
  ARTICLE: "brand",
  NOTES: "neutral",
  PRACTICE: "success",
} as const;

interface Resource {
  id: string;
  title: string;
  type: keyof typeof TYPE_TONE;
  url: string;
  provider: string | null;
  difficulty: string;
  topic: { name: string } | null;
}

interface Topic {
  slug: string;
  name: string;
}

export default async function AdminResourcesPage() {
  await requireAdmin();
  const [resources, topics] = await Promise.all([
    serverGet<Resource[]>("/admin/resources"),
    serverGet<Topic[]>("/topics"),
  ]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Resources"
        description="Curated videos, articles and notes recommended to students based on their mistakes."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Add a resource</CardTitle>
          </CardHeader>
          <CardContent>
            <ResourceForm topics={topics} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Library ({resources.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {resources.length === 0 ? (
              <p className="text-sm text-content-muted">
                No resources yet. Add one on the left.
              </p>
            ) : (
              <ul className="divide-y divide-surface-border">
                {resources.map((resource) => (
                  <li
                    key={resource.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        <BookOpen className="h-4 w-4 text-content-muted" />
                        <span className="truncate">{resource.title}</span>
                        <Badge tone={TYPE_TONE[resource.type]}>
                          {resource.type}
                        </Badge>
                      </p>
                      <p className="text-xs text-content-muted">
                        {resource.provider ? `${resource.provider} · ` : ""}
                        {resource.topic?.name ?? "General"} ·{" "}
                        {resource.difficulty}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-link hover:underline"
                      >
                        Open <ExternalLink className="h-3 w-3" />
                      </a>
                      <DeleteButton
                        url={`/api/admin/resources/${resource.id}`}
                        confirmMessage={`Delete "${resource.title}"?`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

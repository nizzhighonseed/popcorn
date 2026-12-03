import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Lightbulb,
  Target,
} from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getRecommendations } from "@/lib/recommendations";
import { getWeakTopics } from "@/lib/stats";
import { languageLabel } from "@/lib/languages";
import {
  Badge,
  buttonClasses,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { RecommendationActions } from "@/components/learning/recommendation-actions";
import { RefreshPlanButton } from "@/components/learning/refresh-plan-button";

export const metadata: Metadata = { title: "Learning Plan" };
export const dynamic = "force-dynamic";

export default async function LearningPlanPage() {
  const user = await requireUser("/learning-plan");
  const [recommendations, weakTopics] = await Promise.all([
    getRecommendations(user.id),
    getWeakTopics(6),
  ]);

  const suggested = recommendations.suggested;
  const topics = suggested.filter((r) => r.type === "TOPIC");
  const resources = suggested.filter((r) => r.type === "RESOURCE");
  const problems = suggested.filter((r) => r.type === "PROBLEM");

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Learning Plan"
        description="A personal plan built from repeated evidence in your submissions — not one-off mistakes."
        actions={<RefreshPlanButton />}
      />

      {weakTopics.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-amber-500" /> This week&apos;s
              focus
            </CardTitle>
            <p className="text-sm text-content-muted">
              These topics have shown repeated mistakes. We use them to choose
              what to recommend.
            </p>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {weakTopics.map((topic) => (
                <Badge key={topic.id} tone="warning">
                  {topic.label} · {topic.count}×
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {suggested.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Your plan is being built"
          description="Keep solving problems. Once a mistake repeats, we will suggest focused lessons, resources, and practice — with the reason for each."
          action={
            <Link href="/problems" className={buttonClasses("primary", "sm")}>
              Practice problems
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <SectionHeading title="Review the theory" count={topics.length} />
            {topics.length === 0 && <SectionEmpty />}
            {topics.map((rec) => (
              <Card key={rec.id}>
                <CardContent className="pt-5">
                  <Badge tone="brand">
                    <Lightbulb className="h-3 w-3" /> Topic
                  </Badge>
                  <p className="mt-2 font-semibold">{rec.title}</p>
                  <p className="mt-1 text-sm text-content-muted">{rec.reason}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <Link
                      href={`/problems?topic=${rec.topic?.slug ?? ""}`}
                      className="text-xs font-medium text-brand-link hover:underline"
                    >
                      Practise this topic
                    </Link>
                    <RecommendationActions id={rec.id} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="space-y-4">
            <SectionHeading title="Watch or read" count={resources.length} />
            {resources.length === 0 && <SectionEmpty />}
            {resources.map((rec) => (
              <Card key={rec.id}>
                <CardContent className="pt-5">
                  <Badge tone="info">
                    <BookOpen className="h-3 w-3" />{" "}
                    {rec.resource?.type.toLowerCase() ?? "resource"}
                  </Badge>
                  <p className="mt-2 font-semibold">{rec.title}</p>
                  <p className="mt-1 text-sm text-content-muted">{rec.reason}</p>
                  <div className="mt-3 flex items-center justify-between">
                    {rec.resource && (
                      <a
                        href={rec.resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-link hover:underline"
                      >
                        Open <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <RecommendationActions id={rec.id} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="space-y-4">
            <SectionHeading title="Practise" count={problems.length} />
            {problems.length === 0 && <SectionEmpty />}
            {problems.map((rec) => (
              <Card key={rec.id}>
                <CardContent className="pt-5">
                  <Badge tone="success">
                    <Target className="h-3 w-3" /> Problem
                  </Badge>
                  <p className="mt-2 font-semibold">{rec.title}</p>
                  <p className="mt-1 text-sm text-content-muted">{rec.reason}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {rec.problem && (
                      <Link
                        href={`/problems/${rec.problem.slug}/solve`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-link hover:underline"
                      >
                        Solve <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                    <RecommendationActions id={rec.id} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {(recommendations.completed.length > 0 ||
        recommendations.dismissed.length > 0) && (
        <div className="mt-8 space-y-3">
          <details className="rounded-xl border border-surface-border p-4">
            <summary className="cursor-pointer text-sm font-medium">
              Completed ({recommendations.completed.length})
            </summary>
            <ul className="mt-3 space-y-1 text-sm text-content-muted">
              {recommendations.completed.map((rec) => (
                <li key={rec.id}>✓ {rec.title}</li>
              ))}
            </ul>
          </details>
          <details className="rounded-xl border border-surface-border p-4">
            <summary className="cursor-pointer text-sm font-medium">
              Dismissed ({recommendations.dismissed.length})
            </summary>
            <ul className="mt-3 space-y-1 text-sm text-content-muted">
              {recommendations.dismissed.map((rec) => (
                <li key={rec.id}>— {rec.title}</li>
              ))}
            </ul>
          </details>
        </div>
      )}

      <p className="mt-8 text-center text-xs text-content-muted">
        Preferred languages:{" "}
        {user.preferredLanguages.length
          ? user.preferredLanguages.map(languageLabel).join(", ")
          : "none selected yet"}
      </p>
    </div>
  );
}

function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="font-semibold">{title}</h2>
      <Badge tone="neutral">{count}</Badge>
    </div>
  );
}

function SectionEmpty() {
  return (
    <div className="rounded-lg border border-dashed border-surface-border p-4 text-sm text-content-muted">
      Nothing here yet.
    </div>
  );
}

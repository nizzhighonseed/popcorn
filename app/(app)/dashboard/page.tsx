import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Layers,
  ListChecks,
  Sparkles,
  Target,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getStudentStats } from "@/lib/stats";
import { getRecommendations } from "@/lib/recommendations";
import { languageLabel } from "@/lib/languages";
import { ActivityChart } from "@/components/activity-chart";
import { StatCard } from "@/components/stat-card";
import { VerdictBadge } from "@/components/verdict-badge";
import {
  Badge,
  buttonClasses,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
} from "@/components/ui";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Your learning space" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [stats, recommendations] = await Promise.all([
    getStudentStats(user.id),
    getRecommendations(user.id),
  ]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = user.name.split(" ")[0];
  const next = recommendations.suggested.slice(0, 3);

  return (
    <div className="animate-fade-in space-y-6">
      <section className="relative isolate overflow-hidden rounded-[28px] bg-[#19243a] px-6 py-7 text-white shadow-[0_20px_44px_-30px_rgba(0,0,0,0.9)] sm:px-8 sm:py-9">
        <div className="absolute -right-10 -top-20 -z-10 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="absolute -bottom-28 right-40 -z-10 h-56 w-56 rounded-full bg-coral-500/10 blur-3xl" />
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-brand-200">
              <Sparkles className="h-3.5 w-3.5" /> Your learning space
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{greeting}, {firstName}!</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-content-muted sm:text-base">Every problem you try is progress. Ready for one more little win?</p>
          </div>
          <Link href="/problems" className={buttonClasses("primary", "md", "h-11 shrink-0 rounded-xl px-5 shadow-lg shadow-black/20")}>
            <BookOpen className="h-4 w-4" /> Find a challenge <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-sm">
          <span className="inline-flex items-center gap-2 text-content-muted"><Flame className="h-4 w-4 text-[#ffb15c]"/><strong className="text-white">{stats.streak} day{stats.streak === 1 ? "" : "s"}</strong> streak</span>
          <span className="inline-flex items-center gap-2 text-content-muted"><CheckCircle2 className="h-4 w-4 text-emerald-300"/><strong className="text-white">{stats.solvedCount}</strong> problems solved</span>
          <span className="inline-flex items-center gap-2 text-content-muted"><Sparkles className="h-4 w-4 text-amber-200"/>Small bites, big breakthroughs</span>
        </div>
        <span className="pointer-events-none absolute -right-2 bottom-0 hidden translate-y-1/4 text-[124px] opacity-[0.12] lg:block" aria-hidden="true">🍿</span>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="Problems solved" value={stats.solvedCount} hint={`${stats.attemptedCount} attempted`} />
        <StatCard icon={<ListChecks className="h-4 w-4" />} label="Submissions" value={stats.totalSubmissions} hint={`${stats.acceptedSubmissions} accepted`} />
        <StatCard icon={<TrendingUp className="h-4 w-4" />} label="Acceptance rate" value={`${stats.accuracy}%`} hint="Across all submissions" />
        <StatCard icon={<Flame className="h-4 w-4" />} label="Current streak" value={`${stats.streak} ${stats.streak === 1 ? "day" : "days"}`} hint="Keep the rhythm going" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div><CardTitle>Your practice rhythm</CardTitle><p className="mt-1 text-sm text-content-muted">Submissions over the last 14 days</p></div>
              <Badge tone="brand"><Flame className="h-3 w-3" /> {stats.streak} day streak</Badge>
            </CardHeader>
            <CardContent><ActivityChart points={stats.activity} /></CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div><CardTitle>Recent attempts</CardTitle><p className="mt-1 text-sm text-content-muted">Every try teaches you something</p></div>
              <Link href="/submissions" className="inline-flex items-center gap-1 text-sm font-bold text-brand-link hover:underline">See all <ArrowRight className="h-3.5 w-3.5" /></Link>
            </CardHeader>
            <CardContent>
              {stats.recentSubmissions.length === 0 ? (
                <EmptyState icon={<BookOpen className="h-6 w-6" />} title="Your first attempt is waiting" description="Pick a small challenge and get your practice streak started." action={<Link href="/problems" className={buttonClasses("primary", "sm")}>Browse challenges</Link>} />
              ) : (
                <ul className="divide-y divide-surface-border">
                  {stats.recentSubmissions.map((submission) => (
                    <li key={submission.id} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                      <div className="min-w-0"><Link href={`/submissions/${submission.id}`} className="truncate text-sm font-bold hover:text-brand-link">{submission.problemTitle ?? "Code runner session"}</Link><p className="mt-1 text-xs text-content-muted">{languageLabel(submission.language)} <span className="mx-1">·</span> {timeAgo(submission.createdAt)}</p></div>
                      <VerdictBadge status={submission.status} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Skills in the making</CardTitle><p className="mt-1 text-sm text-content-muted">Your solved problems by topic</p></CardHeader>
            <CardContent>
              {stats.topicPerformance.length === 0 ? <p className="text-sm text-content-muted">Your topic progress will show up after your first submission.</p> : (
                <div className="space-y-4">{stats.topicPerformance.map((topic) => <div key={topic.topic}><div className="mb-1.5 flex items-center justify-between text-sm"><span className="font-semibold">{topic.topic}</span><span className="text-xs text-content-muted">{topic.solved}/{topic.attempts} solved</span></div><ProgressBar value={topic.attempts ? (topic.solved / topic.attempts) * 100 : 0} tone="success" className="h-2.5" /></div>)}</div>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className="overflow-hidden border-brand-300/25 bg-brand-500/[0.07]">
            <CardHeader><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300"><Target className="h-4 w-4" /></span><CardTitle>Today’s tiny goal</CardTitle></div></CardHeader>
            <CardContent><p className="text-sm leading-6 text-content-muted">One challenge is enough to keep your momentum. Choose a problem and give it a go.</p><div className="mt-4 flex flex-wrap gap-2"><Link href="/problems" className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-bold text-[#172033] transition hover:bg-brand-400">Pick a challenge <ArrowRight className="h-4 w-4" /></Link><Link href="/rooms" className="inline-flex h-10 items-center gap-2 rounded-xl border border-surface-border px-3 text-sm font-semibold text-content-muted transition hover:bg-surface-muted hover:text-content"><UsersRound className="h-4 w-4" /> Study room</Link></div></CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Target className="h-4 w-4 text-amber-500" /> What to practice</CardTitle><p className="mt-1 text-sm text-content-muted">Patterns we’ve noticed in your attempts.</p></CardHeader>
            <CardContent>{stats.weakTopics.length === 0 ? <p className="text-sm leading-6 text-content-muted">No repeat trouble spots yet. Keep practicing and your personal focus areas will appear here.</p> : <ul className="space-y-2">{stats.weakTopics.map((topic) => <li key={topic.category} className="flex items-center justify-between rounded-xl border border-surface-border px-3 py-2.5"><span className="text-sm font-semibold">{topic.label}</span><Badge tone="warning">{topic.count}×</Badge></li>)}</ul>}</CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between"><div><CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand-500" /> Your next bites</CardTitle><p className="mt-1 text-sm text-content-muted">A few ideas picked for you</p></div><Link href="/learning-plan" className="text-sm font-bold text-brand-link hover:underline">Plan</Link></CardHeader>
            <CardContent>{next.length === 0 ? <p className="text-sm leading-6 text-content-muted">You’re all caught up. Try a tougher problem or revisit a past attempt.</p> : <ul className="space-y-3">{next.map((rec) => <li key={rec.id} className="rounded-xl border border-surface-border bg-surface-muted/45 p-3.5"><Badge tone={rec.type === "PROBLEM" ? "info" : "brand"}>{rec.type.toLowerCase()}</Badge><p className="mt-2 text-sm font-bold">{rec.title}</p><p className="mt-1 text-xs leading-5 text-content-muted">{rec.reason}</p><div className="mt-2">{rec.problem ? <Link href={`/problems/${rec.problem.slug}/solve`} className="inline-flex items-center gap-1 text-xs font-bold text-brand-link hover:underline">Give it a try <ArrowRight className="h-3 w-3" /></Link> : rec.resource ? <a href={rec.resource.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-brand-link hover:underline">Open resource <ArrowRight className="h-3 w-3" /></a> : null}</div></li>)}</ul>}</CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Layers className="h-4 w-4 text-sky-500" /> Your language mix</CardTitle></CardHeader>
            <CardContent>{stats.languageUsage.length === 0 ? <p className="text-sm text-content-muted">Your favorite languages will show up here.</p> : <div className="space-y-3">{stats.languageUsage.map((usage) => { const total = stats.languageUsage.reduce((sum, item) => sum + item.count, 0); return <div key={usage.language}><div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{languageLabel(usage.language)}</span><span className="text-xs text-content-muted">{Math.round((usage.count / total) * 100)}%</span></div><ProgressBar value={(usage.count / total) * 100} tone="brand" /></div>; })}</div>}</CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

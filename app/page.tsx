import type { Metadata } from "next";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowRight,
  AudioLines,
  BadgeCheck,
  BookOpen,
  BrainCircuit,
  Check,
  Code2,
  Flame,
  Headphones,
  MessageCircle,
  Play,
  Radio,
  ScreenShare,
  Sparkles,
  UsersRound,
  Video,
  WandSparkles,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { buttonClasses } from "@/components/ui";
import { PopcornMark } from "@/components/brand/popcorn-mark";
import { HeroPopcorn } from "@/components/landing/hero-popcorn";

export const metadata: Metadata = {
  title: "POPCORN — Write code. Learn together.",
};

const FEATURES = [
  { icon: BrainCircuit, color: "text-violet-300 bg-violet-500/10 ring-violet-300/15", title: "Feedback that teaches", body: "Understand the why behind a bug, then try the fix yourself. Helpful hints, not answer dumps." },
  { icon: WandSparkles, color: "text-brand-300 bg-brand-500/10 ring-brand-300/15", title: "A path that fits you", body: "Your practice shapes what comes next: focus topics, friendly nudges, and problems at your pace." },
  { icon: Code2, color: "text-ice-300 bg-ice-400/10 ring-ice-300/15", title: "A runner with guardrails", body: "Run C, C++, Java, Python, JavaScript, or C# in a sandbox built to keep code isolated." },
  { icon: UsersRound, color: "text-coral-300 bg-coral-500/10 ring-coral-300/15", title: "Room to think together", body: "Meet classmates in a study room. Pair on a problem, share a snippet, and compare approaches." },
];

const JOURNEY = [
  { number: "01", name: "Try", detail: "Pick a bite-sized challenge.", color: "border-brand-300/25 bg-brand-500/10 text-brand-200" },
  { number: "02", name: "Debug", detail: "Follow the clues in the output.", color: "border-coral-300/25 bg-coral-500/10 text-coral-200" },
  { number: "03", name: "Learn", detail: "Make sense of the concept.", color: "border-violet-300/25 bg-violet-500/10 text-violet-200" },
  { number: "04", name: "Practice", detail: "Use the idea somewhere new.", color: "border-ice-300/25 bg-ice-400/10 text-ice-300" },
  { number: "05", name: "Improve", detail: "Notice the progress you made.", color: "border-emerald-300/25 bg-emerald-500/10 text-emerald-200" },
];

const PEOPLE = [
  { name: "Ari", initials: "AR", color: "bg-violet-400", speaking: true },
  { name: "Mika", initials: "MK", color: "bg-coral-400", speaking: false },
  { name: "Jules", initials: "JL", color: "bg-ice-400", speaking: false },
];

export default async function LandingPage() {
  const user = await getSessionUser();
  const startHref = user ? "/dashboard" : "/register";

  return (
    <main className="min-h-screen overflow-hidden bg-[#101827] text-[#fff6e6]">
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" aria-label="POPCORN home" className="group flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl border border-brand-300/20 bg-brand-500/10 transition-transform group-hover:-rotate-3"><PopcornMark className="h-9 w-9" /></span>
          <span className="text-[17px] font-black tracking-[0.14em]">POPCORN</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-content-muted md:flex" aria-label="Landing page navigation">
          <a href="#how-it-works" className="transition hover:text-content">How it works</a>
          <a href="#learning-path" className="transition hover:text-content">Learning path</a>
          <a href="#study-together" className="transition hover:text-content">Study rooms</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          {user ? <Link href="/dashboard" className={buttonClasses("primary", "md")}>Open my space <ArrowRight className="h-4 w-4" /></Link> : <>
            <Link href="/login" className="hidden rounded-xl px-4 py-2.5 text-sm font-bold text-content-muted transition hover:bg-surface-muted hover:text-content sm:inline-flex">Log in</Link>
            <Link href="/register" className={buttonClasses("primary", "md")}>Join POPCORN <ArrowRight className="h-4 w-4" /></Link>
          </>}
        </div>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 pb-20 pt-6 sm:px-8 sm:pb-28 sm:pt-12 lg:grid-cols-[1.04fr_0.96fr]">
        <div className="pointer-events-none absolute -left-48 top-0 h-[34rem] w-[34rem] rounded-full bg-violet-500/[0.08] blur-3xl" />
        <div className="pointer-events-none absolute right-0 top-16 h-80 w-80 rounded-full bg-brand-500/[0.07] blur-3xl" />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-300/20 bg-brand-500/[0.08] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-200">
            <Sparkles className="h-3.5 w-3.5" /> A coding lab with room for friends
          </div>
          <h1 className="popcorn-display mt-6 max-w-3xl text-[clamp(3.2rem,7.3vw,6.1rem)] font-black leading-[0.97] text-content">
            Write code.<br />
            <span className="text-brand-300">Learn together.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-content-muted sm:text-lg sm:leading-8">
            POPCORN makes programming practice feel less like staring at a wall and more like figuring it out with your people. Try a problem, learn from the bugs, and celebrate the little wins.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={startHref} className={buttonClasses("primary", "lg", "h-14 rounded-2xl px-6 text-base")}>
              <Code2 className="h-5 w-5" /> Start Coding <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/rooms" className={buttonClasses("outline", "lg", "h-14 rounded-2xl border-violet-300/25 bg-violet-500/[0.07] px-6 text-base hover:bg-violet-500/15")}>
              <UsersRound className="h-5 w-5 text-violet-300" /> Join a Study Room
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-content-muted sm:text-sm">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Learn at your pace</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Six languages</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Made for practice</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[570px] lg:ml-auto">
          <div className="absolute -right-3 top-3 z-10 hidden rounded-xl border border-brand-300/20 bg-[#222a3c]/95 px-3 py-2 text-xs font-bold text-brand-200 shadow-xl backdrop-blur sm:flex sm:items-center sm:gap-2"><Flame className="h-4 w-4 text-coral-300" /> One more small win</div>
          <HeroPopcorn />
          <div className="absolute bottom-[5%] left-[0%] z-10 hidden w-[210px] rounded-2xl border border-surface-border bg-[#182338]/95 p-3 shadow-2xl backdrop-blur sm:block">
            <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-200"><BadgeCheck className="h-4 w-4" /> Nice attempt — you&apos;re close</div>
            <p className="mt-1.5 text-[10px] leading-4 text-content-muted">Try checking what happens on the final loop pass.</p>
          </div>
          <div className="absolute right-[2%] top-[15%] z-10 hidden rounded-xl border border-violet-300/15 bg-[#182338]/95 px-3 py-2 text-[11px] font-semibold text-violet-200 shadow-xl sm:block"><AudioLines className="mr-1 inline h-3.5 w-3.5" /> Ideas are popping</div>
        </div>
      </section>

      <section id="how-it-works" className="border-y border-surface-border bg-[#131e31] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-coral-300">A few good reasons</p>
            <h2 className="popcorn-display mt-3 text-3xl font-bold sm:text-4xl">Your next idea is closer than you think.</h2>
            <p className="mt-3 leading-7 text-content-muted">A place to explore, make mistakes safely, and get unstuck with friends or helpful feedback.</p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {FEATURES.map(({ icon: Icon, color, title, body }, index) => (
              <article key={title} className="rounded-2xl border border-surface-border bg-surface-muted/65 p-5 transition-colors hover:border-brand-300/30">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${color}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="mt-4 font-bold text-content">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-content-muted">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="learning-path" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-brand-300">The POPCORN loop</p>
            <h2 className="popcorn-display mt-3 text-3xl font-bold sm:text-4xl">Progress isnt&apos;t a straight line.</h2>
            <p className="mt-3 max-w-xl leading-7 text-content-muted">Try it. Miss something. Learn the pattern. Then come back a little stronger.</p>
          </div>
          <Link href={startHref} className="inline-flex items-center gap-2 text-sm font-bold text-brand-200 hover:text-brand-100">Start your loop <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="relative mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="pointer-events-none absolute left-[7%] right-[7%] top-8 hidden h-px bg-gradient-to-r from-brand-400/30 via-coral-400/40 to-emerald-300/30 lg:block" />
          {JOURNEY.map((step, index) => (
            <article key={step.name} className="relative rounded-2xl border border-surface-border bg-surface-muted/50 p-4">
              <div className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-xl border text-xs font-black ${step.color}`}>{step.number}</div>
              <h3 className="mt-4 font-bold">{step.name}</h3>
              <p className="mt-1 text-xs leading-5 text-content-muted">{step.detail}</p>
              {index < JOURNEY.length - 1 && <ArrowRight className="absolute right-4 top-[26px] hidden h-4 w-4 text-content-muted/50 lg:block" />}
            </article>
          ))}
        </div>
      </section>

      <section id="study-together" className="border-y border-surface-border bg-[#131e31] py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-300">Good company, better questions</p>
            <h2 className="popcorn-display mt-3 text-3xl font-bold leading-tight sm:text-4xl">Pull up a chair in the study room.</h2>
            <p className="mt-4 max-w-lg leading-7 text-content-muted">Work through a tricky concept together. See who&apos;s here, share code when you choose, and keep chat separate from the editor so you stay in control.</p>
          </div>
          <Link href="/rooms" className={buttonClasses("outline", "md", "mt-7 border-violet-300/25 bg-violet-500/10 text-violet-100 hover:bg-violet-500/20")}>
            <UsersRound className="h-4 w-4" /> Explore study rooms <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="relative overflow-hidden rounded-[28px] border border-brand-300/20 bg-gradient-to-br from-brand-500/[0.13] via-surface-muted to-coral-500/[0.1] p-7 sm:p-10">
          <div className="absolute -right-10 -top-14 opacity-[0.12]"><PopcornMark className="h-52 w-52" /></div>
          <div className="relative max-w-2xl"><p className="text-xs font-black uppercase tracking-[0.18em] text-brand-200">Your seat is open</p><h2 className="popcorn-display mt-3 text-3xl font-bold sm:text-4xl">A small step can spark a big idea.</h2><p className="mt-3 leading-7 text-content-muted">Open a challenge, ask a friend to join, and see what clicks.</p><div className="mt-6 flex flex-col gap-3 sm:flex-row"><Link href={startHref} className={buttonClasses("primary", "md")}><Play className="h-4 w-4 fill-current" /> Start Coding</Link><Link href="/rooms" className={buttonClasses("outline", "md")}><UsersRound className="h-4 w-4" /> Join a Study Room</Link></div></div>
        </div>
      </section>

      <footer className="border-t border-surface-border px-5 py-7 text-center text-xs text-content-muted">
        <span className="font-black tracking-[0.13em] text-content">POPCORN</span><span className="mx-2">·</span>Make progress. Share the popcorn.
      </footer>
    </main>
  );
}
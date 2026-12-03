import Link from "next/link";
import { ArrowLeft, BrainCircuit, ShieldCheck, TerminalSquare } from "lucide-react";
import { PopcornMark } from "@/components/brand/popcorn-mark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 grid-bg opacity-20" />
        <div className="absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-brand-300/20 bg-brand-500/10">
            <PopcornMark className="h-9 w-9" />
          </span>
          <span className="text-lg font-black tracking-[0.12em]">POPCORN</span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight">
            Learn by doing. Get better one tiny win at a time.
          </h2>
          <p className="mt-3 text-slate-300">
            Practice solo or with friends, learn from the bugs, and stack up the little wins.
          </p>
          <ul className="mt-8 space-y-4 text-sm text-slate-200">
            <li className="flex items-center gap-3">
              <TerminalSquare className="h-5 w-5 text-brand-300" />
              Safe sandboxed execution for six languages
            </li>
            <li className="flex items-center gap-3">
              <BrainCircuit className="h-5 w-5 text-brand-300" />
              Plain-language feedback and complexity analysis
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-brand-300" />
              Private accounts with student and admin roles
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-slate-400">
          Built for a small campus community.
        </p>
      </div>

      <div className="flex flex-col bg-surface">
        <div className="flex items-center justify-between p-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-medium text-content-muted hover:text-content"
          >
            <ArrowLeft className="h-4 w-4" /> Back home
          </Link>
          <span className="text-sm font-black tracking-[0.12em] lg:hidden">POPCORN</span>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-16">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}

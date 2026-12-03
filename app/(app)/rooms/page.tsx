import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, AudioLines, BookOpen, Check, Code2, LockKeyhole, Radio, UsersRound } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { STUDY_ROOMS } from "@/lib/rooms";
import { buttonClasses, Card } from "@/components/ui";

export const metadata: Metadata = { title: "Study Rooms" };
export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  await requireUser("/rooms");

  return (
    <div className="space-y-7 animate-fade-in">
      <section className="relative isolate overflow-hidden rounded-[26px] border border-violet-300/15 bg-gradient-to-br from-violet-500/[0.12] via-surface-muted to-ice-400/[0.08] p-6 sm:p-8">
        <div className="absolute -right-10 -top-16 -z-10 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.15em] text-violet-200"><UsersRound className="h-3.5 w-3.5" /> Study together</span>
            <h1 className="popcorn-display mt-4 text-3xl font-bold sm:text-4xl">Bring a question. Leave with a breakthrough.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-content-muted sm:text-base">Drop into a shared room to think out loud, compare approaches, and work through a problem with classmates.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-xl border border-surface-border bg-surface/70 px-3 py-2 text-xs font-semibold text-content-muted"><LockKeyhole className="h-4 w-4 text-emerald-300" /> Join only when you choose</span>
            <span className="inline-flex items-center gap-2 rounded-xl border border-surface-border bg-surface/70 px-3 py-2 text-xs font-semibold text-content-muted"><Code2 className="h-4 w-4 text-ice-300" /> Shared code starts view-only</span>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-black uppercase tracking-[0.16em] text-brand-300">Pick a table</p><h2 className="mt-1 text-xl font-bold">Open study rooms</h2></div>
          <p className="text-xs text-content-muted">Room previews use sample identities; live participants appear after you join.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {STUDY_ROOMS.map((room, index) => (
            <Card key={room.id} className="group overflow-hidden border-surface-border bg-surface-muted/45 transition duration-200 hover:-translate-y-0.5 hover:border-violet-300/30 hover:bg-surface-muted">
              <div className="h-1 w-full bg-gradient-to-r from-violet-400 via-ice-400 to-brand-400" />
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div><div className="flex items-center gap-2"><span className="grid h-10 w-10 place-items-center rounded-xl border border-violet-300/15 bg-violet-500/10 text-violet-200"><BookOpen className="h-4 w-4" /></span><span className="text-[10px] font-bold uppercase tracking-[0.14em] text-content-muted">Room 0{index + 1}</span></div><h3 className="mt-4 text-lg font-bold">{room.name}</h3></div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/15 bg-emerald-300/[0.07] px-2.5 py-1 text-[10px] font-bold text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Open</span>
                </div>
                <p className="mt-2 text-xs font-semibold text-violet-200">{room.topic}<span className="mx-2 text-content-muted">·</span>{room.difficulty}</p>
                <p className="mt-2 min-h-10 text-sm leading-6 text-content-muted">{room.description}</p>
                <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-4">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2" aria-label={`${room.previewPeople.length} fictional room-preview participants`}>
                      {room.previewPeople.slice(0, 4).map((person) => <span key={person.name} title={`${person.name} · sample identity`} className="grid h-8 w-8 place-items-center rounded-full border-2 border-surface-muted text-[9px] font-black text-[#101827]" style={{ backgroundColor: person.color }}>{person.initials}</span>)}
                    </div>
                    <span className="text-[10px] text-content-muted">sample roster</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-content-muted"><AudioLines className="h-3.5 w-3.5 text-ice-300" /> code & chat</div>
                </div>
                <Link href={`/rooms/${room.id}`} className={buttonClasses("outline", "md", "mt-4 w-full border-violet-300/20 bg-violet-500/[0.07] text-violet-100 hover:bg-violet-500/15")}>
                  Join room <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-3 rounded-2xl border border-surface-border bg-surface-muted/35 p-4 sm:grid-cols-3 sm:p-5">
        <div className="flex gap-3"><span className="mt-0.5 text-emerald-300"><Check className="h-4 w-4" /></span><p className="text-xs leading-5 text-content-muted"><strong className="text-content">You choose what to share.</strong> Camera and mic are off until you turn them on.</p></div>
        <div className="flex gap-3"><span className="mt-0.5 text-ice-300"><Code2 className="h-4 w-4" /></span><p className="text-xs leading-5 text-content-muted"><strong className="text-content">Shared code is view-only first.</strong> Ask for edit access before changing the room snippet.</p></div>
        <div className="flex gap-3"><span className="mt-0.5 text-violet-300"><Radio className="h-4 w-4" /></span><p className="text-xs leading-5 text-content-muted"><strong className="text-content">Presence is live.</strong> Chat, code updates, and call status update while you are connected.</p></div>
      </section>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Code2,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UsersRound,
  UserRound,
  X,
} from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { PopcornMark } from "@/components/brand/popcorn-mark";

export interface SidebarUser {
  name: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  avatarColor: string;
}

const NAV = [
  { href: "/dashboard", label: "Home base", icon: LayoutDashboard },
  { href: "/problems", label: "Practice problems", icon: BookOpen },
  { href: "/workspace", label: "Code runner", icon: Code2 },
  { href: "/rooms", label: "Study rooms", icon: UsersRound },
  { href: "/submissions", label: "My submissions", icon: History },
  { href: "/learning-plan", label: "Learning plan", icon: GraduationCap },
  { href: "/profile", label: "Profile", icon: UserRound },
];

const ADMIN_NAV = [{ href: "/admin", label: "Admin area", icon: ShieldCheck }];
const MOBILE_NAV = NAV.filter((item) => ["/dashboard", "/problems", "/rooms", "/workspace"].includes(item.href));

function Brand() {
  return (
    <Link href="/dashboard" aria-label="POPCORN home" className="group flex items-center gap-3 px-1">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-brand-300/20 bg-brand-500/10 transition-transform group-hover:-rotate-3">
        <PopcornMark className="h-9 w-9" />
      </span>
      <span>
        <span className="block text-[16px] font-black leading-none tracking-[0.13em] text-content">POPCORN</span>
        <span className="mt-1.5 block text-[9px] font-bold uppercase tracking-[0.18em] text-content-muted">code, then hang out</span>
      </span>
    </Link>
  );
}

function NavLinks({
  role,
  onNavigate,
  compact = false,
}: {
  role: "STUDENT" | "ADMIN";
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const pathname = usePathname();
  const items = role === "ADMIN" ? [...NAV, ...ADMIN_NAV] : NAV;

  return (
    <nav aria-label="Main navigation" className={cn("flex", compact ? "justify-around gap-1" : "flex-col gap-1")}>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        if (compact && !MOBILE_NAV.some((mobile) => mobile.href === item.href)) return null;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            aria-label={compact ? item.label : undefined}
            className={cn(
              "group relative flex items-center transition-colors",
              compact
                ? "min-w-[58px] flex-col gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold"
                : "gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold",
              active
                ? "bg-brand-500/10 text-brand-300"
                : "text-content-muted hover:bg-surface-muted hover:text-content",
            )}
          >
            {active && !compact && <span className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-brand-400" />}
            <Icon className={cn("shrink-0", compact ? "h-5 w-5" : "h-4 w-4")} aria-hidden="true" />
            {!compact && <span>{item.label}</span>}
            {compact && <span>{item.href === "/workspace" ? "Runner" : item.href === "/dashboard" ? "Home" : item.label.split(" ")[0]}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function UserCard({ user }: { user: SidebarUser }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-surface-border bg-surface-muted/60 p-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ring-1 ring-white/10" style={{ backgroundColor: user.avatarColor }}>
        {initials(user.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-content">{user.name}</p>
        <p className="truncate text-xs text-content-muted">{user.role === "ADMIN" ? "Admin" : "Student account"}</p>
      </div>
    </div>
  );
}

export function Sidebar({ user }: { user: SidebarUser }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-surface-border bg-surface px-5 py-6 lg:flex">
        <Brand />
        <div className="mb-3 mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-content-muted">Your learning space</div>
        <div className="flex-1 overflow-y-auto"><NavLinks role={user.role} /></div>
        <div className="mt-4 rounded-2xl border border-brand-500/15 bg-brand-500/[0.06] p-3">
          <div className="flex items-center gap-2 text-xs font-bold text-brand-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400"/> Small bites add up</div>
          <p className="mt-1 text-[11px] leading-5 text-content-muted">A little practice today makes tomorrow easier.</p>
        </div>
        <div className="mt-4 space-y-2">
          <UserCard user={user} />
          <div className="flex items-center justify-between px-1">
            <ThemeToggle />
            <button type="button" onClick={logout} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-content-muted transition hover:bg-surface-muted hover:text-content">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-surface-border bg-surface/95 px-4 backdrop-blur-xl lg:hidden">
        <Brand />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button type="button" onClick={() => setOpen(true)} aria-label="Open navigation menu" aria-expanded={open} className="flex h-10 w-10 items-center justify-center rounded-xl border border-surface-border bg-surface-muted text-content transition hover:border-brand-500/40">
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
            <motion.button type="button" aria-label="Close navigation menu" className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside role="dialog" aria-modal="true" aria-label="Navigation menu" className="absolute inset-y-0 left-0 flex w-[min(84vw,340px)] flex-col border-r border-surface-border bg-surface p-5 shadow-2xl" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 340, damping: 34 }}>
              <div className="flex items-center justify-between"><Brand /><button type="button" onClick={() => setOpen(false)} aria-label="Close navigation menu" className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-surface-muted"><X className="h-5 w-5" /></button></div>
              <div className="mb-3 mt-8 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-content-muted">Navigate</div>
              <div className="flex-1 overflow-y-auto"><NavLinks role={user.role} onNavigate={() => setOpen(false)} /></div>
              <div className="mt-4 space-y-3"><UserCard user={user} /><div className="flex items-center justify-between"><ThemeToggle /><button type="button" onClick={logout} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-content-muted hover:bg-surface-muted"><LogOut className="h-4 w-4" /> Sign out</button></div></div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-xl lg:hidden">
        <NavLinks role={user.role} compact />
      </div>
    </>
  );
}

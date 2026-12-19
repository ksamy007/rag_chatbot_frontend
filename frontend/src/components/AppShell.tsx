"use client";
import { BarChart3, BookOpen, Building2, FileText, LogOut, Menu, Ticket, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSession } from "@/lib/hooks";
import { BACKEND } from "@/lib/api";
import { getInstitution, listTickets, logout } from "@/lib/mock-db";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/util";
import { Avatar, InstLogo } from "./ui";

export const homeFor = (r: Role) => ({ superadmin: "/admin", inst_admin: "/manage", tutor: "/tutor", student: "/student" })[r];

const NAV: Record<Role, { href: string; label: string; icon: ReactNode }[]> = {
  superadmin: [
    { href: "/admin", label: "Institutions", icon: <Building2 size={18} /> },
  ],
  inst_admin: [
    { href: "/manage", label: "Overview & users", icon: <Users size={18} /> },
  ],
  tutor: [
    { href: "/tutor", label: "Insights", icon: <BarChart3 size={18} /> },
    { href: "/tutor/documents", label: "Documents", icon: <FileText size={18} /> },
    { href: "/tutor/tickets", label: "Tickets", icon: <Ticket size={18} /> },
    // Accounts live in the backend; mock mode manages them in the institution pages instead.
    ...(BACKEND ? [{ href: "/tutor/users", label: "Users", icon: <Users size={18} /> }] : []),
  ],
  student: [
    { href: "/student", label: "My subjects", icon: <BookOpen size={18} /> },
  ],
};
const ROLE_LABEL: Record<Role, string> = { superadmin: "Platform admin", inst_admin: "Institution admin", tutor: "Tutor", student: "Student" };

export function AppShell({ children }: { children: ReactNode }) {
  const { user, mounted, v } = useSession();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const home = user ? homeFor(user.role) : "";
  // Role guard: bounce signed-out users to /login, and people who open another role's URL to their own home.
  const allowed = !!user && path.startsWith(home);
  useEffect(() => {
    if (!mounted) return;
    if (!user) router.replace("/login");
    else if (!allowed) router.replace(home);
  }, [mounted, user, allowed, home, router]);
  useEffect(() => setOpen(false), [path]);

  const inst = useMemo(() => getInstitution(user?.instId), [user, v]);
  const openTickets = useMemo(
    () => (user?.role === "tutor" && user.instId ? listTickets(user.instId, user.id).filter((t) => t.status === "open").length : 0),
    [user, v],
  );

  if (!mounted || !user || !allowed) return <div className="grid min-h-screen place-items-center text-sm text-white/30">Loading…</div>;

  const nav = NAV[user.role];
  const sidebar = (
    <div className="flex h-full flex-col p-4">
      <div className="mb-8 flex items-center gap-3 px-2 pt-1">
        <InstLogo inst={inst} size={38} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{inst?.name ?? "Tutor Portal"}</p>
          <p className="truncate text-[11px] text-white/40">{inst?.tagline || ROLE_LABEL[user.role]}</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1">
        {nav.map((n) => {
          const active = n.href === home ? path === n.href || (user.role === "student" && path.startsWith("/student")) : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href}
              className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", active ? "bg-brand/15 text-white" : "text-white/50 hover:bg-white/5 hover:text-white")}>
              <span className={active ? "text-brand" : ""}>{n.icon}</span>
              {n.label}
              {n.label === "Tickets" && openTickets > 0 && <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">{openTickets}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
        <Avatar name={user.name} size={34} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{user.name}</p>
          <p className="text-[11px] text-white/40">{ROLE_LABEL[user.role]}</p>
        </div>
        <button onClick={() => { logout(); router.replace("/login"); }} className="rounded-lg p-2 text-white/40 hover:bg-white/5 hover:text-white" aria-label="Sign out"><LogOut size={16} /></button>
      </div>
    </div>
  );

  // Tenant colour. Platform admin keeps the default violet.
  const style = (user.role !== "superadmin" && inst ? { "--brand": inst.color } : undefined) as React.CSSProperties | undefined;

  return (
    <div style={style} className="relative min-h-screen">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/3 h-[500px] w-[500px] rounded-full bg-brand/[0.12] blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-[400px] w-[400px] rounded-full bg-brand/[0.06] blur-[120px]" />
      </div>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/[0.06] bg-ink-900/80 backdrop-blur lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/70" />
          <aside className="relative h-full w-72 bg-ink-900" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/[0.06] bg-ink-950/80 px-4 py-3 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(!open)} className="rounded-lg p-2 text-white/70 hover:bg-white/5" aria-label="Menu">{open ? <X size={20} /> : <Menu size={20} />}</button>
        <InstLogo inst={inst} size={28} />
        <span className="text-sm font-semibold text-white">{inst?.name ?? "Tutor Portal"}</span>
      </header>
      <main className="px-4 py-8 sm:px-8 lg:ml-64 lg:px-10">
        <div className="mx-auto max-w-6xl animate-rise">{children}</div>
      </main>
    </div>
  );
}

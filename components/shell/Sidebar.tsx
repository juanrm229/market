import Link from "next/link";
import { Suspense } from "react";
import { getAllStatus } from "@/lib/data";
import type { Viewer } from "@/lib/rbac";
import { ROLE_META } from "@/lib/rbac";
import { NavLinks } from "./NavLinks";
import { Logo } from "./Logo";

export function Sidebar({ viewer }: { viewer: Viewer }) {
  return (
    <aside className="no-print sticky top-4 hidden h-[calc(100dvh-2rem)] w-[248px] shrink-0 flex-col rounded-[24px] border border-line bg-surface p-4 shadow-[var(--shadow)] lg:flex dark:bg-[var(--surface-glass)] dark:backdrop-blur-xl">
      <Link href="/" className="mb-6 flex items-center gap-3 px-1.5">
        <Logo />
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight">MNB Yard OS</div>
          <div className="text-[11px] text-ink-3">PT Meranti Nusa Bahari</div>
        </div>
      </Link>
      <div className="scroll-thin -mx-1 flex-1 overflow-y-auto px-1">
        <NavLinks perms={viewer.perms} />
      </div>
      <div className="mt-4 space-y-3">
        {viewer.perms.includes("panel.integrasi") && (
          <Suspense fallback={<div className="skeleton h-20" />}>
            <SidebarHealth />
          </Suspense>
        )}
        <div className="rounded-2xl bg-surface-2 p-3">
          <div className="text-[12px] font-medium">{ROLE_META[viewer.role].label}</div>
          <div className="mt-0.5 text-[11px] leading-snug text-ink-3">{ROLE_META[viewer.role].desc}</div>
        </div>
      </div>
    </aside>
  );
}

async function SidebarHealth() {
  const all = await getAllStatus();
  const short: Record<string, string> = { hpp: "Kalkulator HPP", staff: "Staff Workspace", accurate: "Accurate Live", scoring: "Client Scoring" };
  return (
    <Link href="/panel/integrasi" className="block space-y-1.5 rounded-2xl border border-line p-3 transition hover:border-line-2">
      {all.map((s) => (
        <div key={s.key} className="flex items-center gap-2 text-[11.5px]">
          <span className="h-2 w-2 rounded-[3px]" style={{ background: `var(--c-${s.key})` }} />
          <span className="flex-1 text-ink-2">{short[s.key]}</span>
          <span className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-wider" style={{ color: s.mode === "live" ? "var(--good-ink)" : s.mode === "error" ? "var(--bad-ink)" : "var(--ink-3)" }}>
            {s.mode === "live" && <span className="live-dot" />}
            {s.mode}
          </span>
        </div>
      ))}
    </Link>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import type { Perm } from "@/lib/rbac";
import { cn } from "@/lib/cn";

const TABS: { href: string; label: string; perm: Perm }[] = [
  { href: "/panel", label: "Ringkasan", perm: "approval.ajukan" },
  { href: "/panel/persetujuan", label: "Persetujuan harga", perm: "approval.ajukan" },
  { href: "/panel/pengguna", label: "Pengguna", perm: "panel.pengguna" },
  { href: "/panel/akses", label: "Matriks akses", perm: "panel.akses" },
  { href: "/panel/log", label: "Log aktivitas", perm: "panel.log" },
  { href: "/panel/integrasi", label: "Integrasi", perm: "panel.integrasi" },
];

export function PanelTabs({ perms }: { perms: Perm[] }) {
  const path = usePathname();
  return (
    <div className="no-print scroll-thin mb-5 flex gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 shadow-[var(--shadow)] sm:inline-flex">
      {TABS.filter((t) => perms.includes(t.perm)).map((t) => {
        const active = t.href === "/panel" ? path === "/panel" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={cn("relative whitespace-nowrap rounded-full px-4 py-2 text-[13px] transition", active ? "text-pill-ink" : "text-ink-2 hover:text-ink")}>
            {active && <motion.span layoutId="panel-tab" className="absolute inset-0 rounded-full bg-pill" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
            <span className="relative">{t.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

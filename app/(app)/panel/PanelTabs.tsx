"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Perm } from "@/lib/rbac";
import { cn } from "@/lib/cn";

const TABS: { href: string; label: string; perm: Perm }[] = [
  { href: "/panel", label: "Ringkasan", perm: "panel.log" },
  { href: "/panel/pengguna", label: "Pengguna", perm: "panel.pengguna" },
  { href: "/panel/akses", label: "Matriks akses", perm: "panel.akses" },
  { href: "/panel/log", label: "Log aktivitas", perm: "panel.log" },
  { href: "/panel/integrasi", label: "Integrasi", perm: "panel.integrasi" },
];

export function PanelTabs({ perms }: { perms: Perm[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Bagian Control Panel" className="no-print scroll-thin mb-5 flex overflow-x-auto border-b border-rule-2">
      {TABS.filter((t) => perms.includes(t.perm)).map((t) => {
        const active = t.href === "/panel" ? path === "/panel" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("relative whitespace-nowrap px-4 py-2.5 text-[13px] transition", active ? "font-semibold text-ink" : "text-ink-2 hover:text-ink")}>
            {t.label}
            {active && <span className="absolute inset-x-0 -bottom-px h-[3px] bg-accent" />}
          </Link>
        );
      })}
    </nav>
  );
}

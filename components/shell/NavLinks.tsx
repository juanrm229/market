"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { NAV, type Perm } from "@/lib/rbac";
import { NavIcon } from "./Icon";
import { cn } from "@/lib/cn";

export function NavLinks({ perms, onNavigate }: { perms: Perm[]; onNavigate?: () => void }) {
  const path = usePathname();
  const items = NAV.filter((n) => perms.includes(n.perm));
  const groups = [...new Set(items.map((n) => n.group))];
  return (
    <nav className="space-y-5">
      {groups.map((g) => (
        <div key={g}>
          <div className="block-no mb-1.5 px-2.5">{g}</div>
          <ul className="space-y-0.5">
            {items.filter((n) => n.group === g).map((n) => {
              const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onNavigate}
                    className={cn("relative flex items-center gap-3 rounded-full px-3 py-2 text-[13.5px] transition-colors", active ? "text-pill-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink")}
                  >
                    {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-pill" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                    <NavIcon name={n.icon} className="relative h-[17px] w-[17px]" />
                    <span className="relative">{n.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

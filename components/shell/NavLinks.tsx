"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons/Icon";
import { NAV, type Perm } from "@/lib/rbac";
import { cn } from "@/lib/cn";

export function NavLinks({ perms, onNavigate, marker = true }: { perms: Perm[]; onNavigate?: () => void; marker?: boolean }) {
  const path = usePathname();
  const items = NAV.filter((n) => perms.includes(n.perm));
  const groups = [...new Set(items.map((n) => n.group))];
  const box = useRef<HTMLElement>(null);
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[data-active='true']");
    if (el && box.current) setTop(el.offsetTop - box.current.offsetTop + el.offsetHeight / 2);
  }, [path, items.length]);

  return (
    <nav ref={box} className="relative space-y-6 pr-[14px]">
      {marker && top !== null && (
        <span aria-hidden className="pointer-events-none absolute right-0 z-10 transition-[top] duration-300" style={{ top: top - 8 }}>
          <svg width="14" height="16" viewBox="0 0 14 16"><path d="M14 1L2 8l12 7z" fill="var(--accent)" /></svg>
        </span>
      )}
      {groups.map((g) => (
        <div key={g}>
          <div className="mono mb-2 px-3 text-[9.5px] uppercase tracking-[0.2em] text-ink-3">{g}</div>
          <ul className="space-y-px">
            {items.filter((n) => n.group === g).map((n) => {
              const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={onNavigate}
                    data-active={active}
                    className={cn(
                      "group relative flex items-center gap-3 border-l-[3px] px-3 py-2 transition-colors",
                      active ? "border-accent bg-plate-2 text-ink" : "border-transparent text-ink-2 hover:bg-plate-2 hover:text-ink",
                    )}
                  >
                    <Icon name={n.icon} size={19} className={active ? "text-accent" : "text-ink-3 group-hover:text-ink-2"} />
                    <span className="display text-[19px] uppercase leading-none tracking-[0.02em]">{n.label}</span>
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

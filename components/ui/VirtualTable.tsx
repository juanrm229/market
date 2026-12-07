"use client";
import { useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Icon } from "@/components/icons/Icon";
import { cn } from "@/lib/cn";

export interface Column<T> {
  key: string;
  header: string;
  width: string; // nilai grid-template-columns, mis. "minmax(220px,2fr)" / "110px"
  align?: "left" | "right";
  render: (row: T) => React.ReactNode;
  sort?: (row: T) => number | string | null;
  className?: string;
}

/** Tabel tervirtualisasi: ribuan baris tetap mulus. Header sticky, sort per kolom. */
export function VirtualTable<T>({
  rows, columns, rowKey, onRowClick, height = 640, rowHeight = 52, initialSort, minWidth = 900, empty = "Tidak ada data.",
}: {
  rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void; height?: number; rowHeight?: number;
  initialSort?: { key: string; dir: "asc" | "desc" }; minWidth?: number; empty?: string;
}) {
  const [sort, setSort] = useState(initialSort);
  const parentRef = useRef<HTMLDivElement>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    const f = col.sort;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = f(a);
      const vb = f(b);
      if (va === null || va === undefined || va === "") return 1;
      if (vb === null || vb === undefined || vb === "") return -1;
      return (typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "id")) * dir;
    });
  }, [rows, sort, columns]);

  const v = useVirtualizer({ count: sorted.length, getScrollElement: () => parentRef.current, estimateSize: () => rowHeight, overscan: 12 });
  const template = columns.map((c) => c.width).join(" ");

  return (
    <div ref={parentRef} className="scroll-thin overflow-auto border border-rule-2 bg-plate" style={{ height: Math.min(height, 48 + Math.max(1, sorted.length) * rowHeight) }}>
      <div style={{ minWidth }}>
        <div role="row" className="sticky top-0 z-10 grid border-b border-rule-2 bg-plate-2" style={{ gridTemplateColumns: template }}>
          {columns.map((c) => {
            const active = sort?.key === c.key;
            return (
              <button
                key={c.key}
                type="button"
                disabled={!c.sort}
                onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: "desc" }))}
                className={cn(
                  "flex items-center gap-1 px-3 py-2.5 mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-3 disabled:cursor-default",
                  c.align === "right" && "justify-end text-right",
                  c.sort && "hover:text-ink",
                  active && "text-ink",
                )}
              >
                {c.header}
                {c.sort && (active ? <Icon name={sort!.dir === "asc" ? "arrow-up" : "arrow-down"} size={12} /> : <Icon name="chevron-down" size={12} className="opacity-40" />)}
              </button>
            );
          })}
        </div>
        {sorted.length === 0 && <div className="p-10 text-center text-[13px] text-ink-3">{empty}</div>}
        <div style={{ height: v.getTotalSize(), position: "relative" }}>
          {v.getVirtualItems().map((vi) => {
            const r = sorted[vi.index];
            return (
              <div
                key={rowKey(r)}
                role="row"
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn("absolute left-0 grid w-full items-center border-b border-rule text-[13px] transition-colors hover:bg-plate-2", onRowClick && "cursor-pointer")}
                style={{ gridTemplateColumns: template, height: rowHeight, transform: `translateY(${vi.start}px)` }}
              >
                {columns.map((c) => (
                  <div key={c.key} className={cn("min-w-0 px-3", c.align === "right" && "num text-right", c.className)}>{c.render(r)}</div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <div className="no-print mb-3 flex flex-wrap items-center gap-2">{children}</div>;
}

export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string; n?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={cn(
            "border px-3 py-1 text-[12px] transition",
            value === o.v ? "border-ink bg-ink font-medium text-paper" : "border-rule-2 text-ink-2 hover:text-ink",
          )}
        >
          {o.label}
          {o.n !== undefined && <span className="num ml-1.5 opacity-70">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

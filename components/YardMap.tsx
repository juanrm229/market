"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { fmt } from "@/lib/format";

/* Peta galangan tampak atas (terinspirasi peta kebun "Vinora"): dock & dermaga sandar,
   kapal yang sedang dikerjakan menyala; satu blok terpilih bercahaya. */

export interface YardShip {
  kapal: string;
  jenis: string;
  owner?: string;
  hari: number; // hari berjalan
  total: number; // durasi rencana
  status: "dock" | "sandar";
  nilai?: number;
  href?: string;
}

const W = 1000;
const H = 560;
const DOCKS = [0, 1, 2, 3, 4].map((i) => ({ id: `DOCK 0${i + 1}`, x: 70 + i * 132, y: 150, w: 92, h: 320 }));
const BERTHS = [0, 1, 2].map((i) => ({ id: `SANDAR ${i + 1}`, x: 760, y: 300 + i * 74, w: 200, h: 46 }));

const DEMO: YardShip[] = [
  { kapal: "TB. ARUNA 12", jenis: "Tug Boat", hari: 9, total: 22, status: "dock" },
  { kapal: "BG. SAMUDRA 2302", jenis: "Barge", hari: 17, total: 26, status: "dock" },
  { kapal: "TB. BORNEO STAR", jenis: "Tug Boat", hari: 3, total: 20, status: "dock" },
  { kapal: "OB. DELTA 3", jenis: "Oil Barge", hari: 24, total: 30, status: "sandar" },
];

function hull(x: number, y: number, w: number, h: number, barge: boolean) {
  if (barge) return `M${x + w * 0.08},${y} L${x + w * 0.92},${y} L${x + w},${y + h * 0.06} L${x + w},${y + h * 0.94} L${x + w * 0.92},${y + h} L${x + w * 0.08},${y + h} L${x},${y + h * 0.94} L${x},${y + h * 0.06} Z`;
  return `M${x + w * 0.12},${y} L${x + w * 0.88},${y} Q${x + w},${y} ${x + w},${y + h * 0.12} L${x + w},${y + h * 0.7} Q${x + w},${y + h * 0.9} ${x + w / 2},${y + h} Q${x},${y + h * 0.9} ${x},${y + h * 0.7} L${x},${y + h * 0.12} Q${x},${y} ${x + w * 0.12},${y} Z`;
}
function hullH(x: number, y: number, w: number, h: number, barge: boolean) {
  // kapal horizontal di dermaga (haluan ke kanan)
  if (barge) return `M${x},${y + h * 0.1} L${x + w * 0.95},${y + h * 0.1} L${x + w},${y + h * 0.5} L${x + w * 0.95},${y + h * 0.9} L${x},${y + h * 0.9} Z`;
  return `M${x},${y + h * 0.12} L${x + w * 0.72},${y + h * 0.12} Q${x + w},${y + h * 0.5} ${x + w * 0.72},${y + h * 0.88} L${x},${y + h * 0.88} Q${x - w * 0.03},${y + h * 0.5} ${x},${y + h * 0.12} Z`;
}

export function YardMap({ ships, variant = "live", onSelectLabel = true }: { ships?: YardShip[]; variant?: "live" | "hero"; onSelectLabel?: boolean }) {
  const list = ships && ships.length ? ships : DEMO;
  const inDock = list.filter((s) => s.status === "dock").slice(0, DOCKS.length);
  const sandar = list.filter((s) => s.status === "sandar").slice(0, BERTHS.length);
  const placed = [
    ...inDock.map((s, i) => ({ s, slot: DOCKS[(i * 2 + 1) % DOCKS.length] ?? DOCKS[i], kind: "dock" as const })),
    ...sandar.map((s, i) => ({ s, slot: BERTHS[i], kind: "sandar" as const })),
  ];
  // urutan slot unik
  const used = new Set<string>();
  placed.forEach((p) => {
    if (used.has(p.slot.id)) p.slot = (p.kind === "dock" ? DOCKS : BERTHS).find((d) => !used.has(d.id)) ?? p.slot;
    used.add(p.slot.id);
  });
  const [sel, setSel] = useState(0);
  const cur = placed[sel];

  return (
    <div className="relative h-full w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Peta galangan: posisi kapal di dock dan dermaga">
        <defs>
          <pattern id="ym-wave" width="22" height="10" patternUnits="userSpaceOnUse">
            <path d="M0 5 Q5.5 1 11 5 T22 5" fill="none" stroke="var(--map-line)" strokeWidth="1" />
          </pattern>
          <pattern id="ym-dots" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="var(--map-line)" />
          </pattern>
          <pattern id="ym-roof" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(90)">
            <rect width="4" height="8" fill="var(--map-line)" />
          </pattern>
          <radialGradient id="ym-glow">
            <stop offset="0" stopColor="rgb(var(--glow))" stopOpacity="0.55" />
            <stop offset="1" stopColor="rgb(var(--glow))" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* daratan & air */}
        <rect width={W} height={H} fill="var(--map-land)" />
        <rect width={W} height={H} fill="url(#ym-dots)" />
        <path d={`M0,${H} L0,410 L700,410 L700,270 L${W},270 L${W},${H} Z`} fill="var(--map-water)" />
        <path d={`M0,${H} L0,410 L700,410 L700,270 L${W},270 L${W},${H} Z`} fill="url(#ym-wave)" />
        <path d="M0,410 L700,410 L700,270 L1000,270" fill="none" stroke="var(--map-line)" strokeWidth="3" />

        {/* jalan & bangunan */}
        <rect x="0" y="118" width={W} height="14" fill="var(--map-line)" opacity="0.5" />
        {[
          { x: 40, y: 22, w: 190, h: 80, t: "WORKSHOP B&P" },
          { x: 250, y: 22, w: 150, h: 80, t: "BENGKEL BUBUT" },
          { x: 420, y: 30, w: 120, h: 70, t: "GUDANG" },
          { x: 560, y: 30, w: 110, h: 70, t: "KANTOR" },
          { x: 760, y: 40, w: 200, h: 150, t: "LAPANGAN MATERIAL" },
        ].map((b) => (
          <g key={b.t}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill="var(--surface-3)" stroke="var(--map-line)" />
            <rect x={b.x + 6} y={b.y + 6} width={b.w - 12} height={b.h - 12} rx="4" fill="url(#ym-roof)" opacity="0.6" />
            <text x={b.x + 10} y={b.y + b.h - 10} fontSize="10" fontFamily="var(--font-mono)" letterSpacing="1.5" fill="var(--ink-3)">{b.t}</text>
          </g>
        ))}

        {/* dock */}
        {DOCKS.map((d) => (
          <g key={d.id}>
            <rect x={d.x - 8} y={d.y} width={d.w + 16} height={d.h} rx="8" fill="none" stroke="var(--map-line)" strokeWidth="2" strokeDasharray="6 5" />
            <rect x={d.x - 8} y={d.y} width="6" height={d.h} fill="var(--map-line)" />
            <rect x={d.x + d.w + 2} y={d.y} width="6" height={d.h} fill="var(--map-line)" />
            <text x={d.x + d.w / 2} y={d.y - 8} textAnchor="middle" fontSize="10" fontFamily="var(--font-mono)" letterSpacing="1.5" fill="var(--ink-3)">{d.id}</text>
          </g>
        ))}
        {/* dermaga sandar */}
        <rect x="740" y="282" width="10" height="250" fill="var(--map-line)" />
        {BERTHS.map((b) => (
          <g key={b.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill="none" stroke="var(--map-line)" strokeDasharray="5 5" />
            <text x={b.x + b.w - 6} y={b.y - 4} textAnchor="end" fontSize="9" fontFamily="var(--font-mono)" letterSpacing="1.4" fill="var(--ink-3)">{b.id}</text>
          </g>
        ))}

        {/* kapal */}
        {placed.map((p, i) => {
          const barge = !/tug|crew|tb\./i.test(p.s.jenis + " " + p.s.kapal);
          const active = i === sel;
          const pr = Math.min(1, p.s.hari / Math.max(1, p.s.total));
          if (p.kind === "dock") {
            const sw = barge ? p.slot.w : p.slot.w * 0.72;
            const sh = barge ? p.slot.h * 0.86 : p.slot.h * 0.56;
            const sx = p.slot.x + (p.slot.w - sw) / 2;
            const sy = p.slot.y + 18;
            return (
              <g key={i} onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} className="cursor-pointer">
                {active && <ellipse cx={sx + sw / 2} cy={sy + sh / 2} rx={sw * 1.3} ry={sh * 0.75} fill="url(#ym-glow)" />}
                <path d={hull(sx, sy, sw, sh, barge)} fill={active ? "rgb(var(--glow) / 0.28)" : "var(--surface)"} stroke={active ? "rgb(var(--glow))" : "var(--ink-3)"} strokeWidth={active ? 2.5 : 1.5} />
                {!barge && <rect x={sx + sw * 0.25} y={sy + sh * 0.22} width={sw * 0.5} height={sh * 0.26} rx="4" fill="var(--surface-3)" stroke="var(--map-line)" />}
                {barge && [0.25, 0.5, 0.75].map((f) => <line key={f} x1={sx + 6} x2={sx + sw - 6} y1={sy + sh * f} y2={sy + sh * f} stroke="var(--map-line)" />)}
                {/* progres pengerjaan */}
                <rect x={sx} y={sy + sh + 10} width={sw} height="5" rx="2.5" fill="var(--surface-3)" />
                <rect x={sx} y={sy + sh + 10} width={sw * pr} height="5" rx="2.5" fill={active ? "rgb(var(--glow))" : "var(--ink-3)"} />
                <text x={p.slot.x + p.slot.w / 2} y={sy + sh + 30} textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill={active ? "var(--ink)" : "var(--ink-3)"}>{p.s.kapal.length > 14 ? p.s.kapal.slice(0, 13) + "…" : p.s.kapal}</text>
                {active && <circle cx={sx + sw / 2} cy={sy + sh / 2} r="7" fill="rgb(var(--glow))" className="beacon" />}
                {active && <circle cx={sx + sw / 2} cy={sy + sh / 2} r="4" fill="rgb(var(--glow))" />}
              </g>
            );
          }
          const sw = p.slot.w * (barge ? 0.95 : 0.6);
          return (
            <g key={i} onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} className="cursor-pointer">
              <path d={hullH(p.slot.x + 4, p.slot.y + 3, sw, p.slot.h - 6, barge)} fill={active ? "rgb(var(--glow) / 0.28)" : "var(--surface)"} stroke={active ? "rgb(var(--glow))" : "var(--ink-3)"} strokeWidth={active ? 2.5 : 1.5} />
              {active && <circle cx={p.slot.x + sw / 2} cy={p.slot.y + p.slot.h / 2} r="6" fill="rgb(var(--glow))" className="beacon" />}
              <text x={p.slot.x + sw + 10} y={p.slot.y + p.slot.h / 2 + 3} fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--ink-3)">{p.s.kapal.slice(0, 16)}</text>
            </g>
          );
        })}
      </svg>

      {variant === "live" && onSelectLabel && cur && (
        <AnimatePresence mode="wait">
          <motion.div
            key={sel}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute left-4 top-4 max-w-[260px] rounded-2xl border border-[rgb(var(--glow)/0.6)] bg-[var(--surface-glass)] px-4 py-3 shadow-xl backdrop-blur-xl"
          >
            <div className="font-mono text-[10px] tracking-[0.14em] text-accent-fg">{cur.slot.id} · {cur.kind === "dock" ? "DI ATAS DOCK" : "SANDAR"}</div>
            <div className="mt-1 text-[15px] font-semibold leading-tight">{cur.s.kapal}</div>
            <div className="text-[12px] text-ink-2">{cur.s.owner ?? cur.s.jenis}</div>
            <div className="num mt-2 flex items-center gap-3 text-[12px] text-ink-2">
              <span>Hari ke-<b className="text-ink">{cur.s.hari}</b> / {cur.s.total}</span>
              {cur.s.nilai !== undefined && <span>{fmt.rpc(cur.s.nilai)}</span>}
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}

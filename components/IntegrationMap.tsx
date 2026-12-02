import { fmt } from "@/lib/format";

type Key = "hpp" | "staff" | "accurate" | "scoring";

const NODES: { key: Key | "web"; x: number; y: number; title: string; sub: string; countLabel?: string }[] = [
  { key: "accurate", x: 20, y: 40, title: "Accurate Live", sub: "faktur & stok", countLabel: "material" },
  { key: "hpp", x: 270, y: 40, title: "Kalkulator HPP", sub: "BoM · HPP · markup", countLabel: "pekerjaan" },
  { key: "staff", x: 520, y: 40, title: "Staff Workspace", sub: "harga terbit · W3", countLabel: "harga terbit" },
  { key: "scoring", x: 520, y: 200, title: "Client Scoring", sub: "project · skor · RFM", countLabel: "client" },
  { key: "web", x: 790, y: 120, title: "Website", sub: "estimasi · pipeline · ⌘K" },
];

const EDGES: { from: [number, number]; to: [number, number]; label: string; back?: boolean; d?: string }[] = [
  { from: [200, 72], to: [270, 72], label: "harga beli live" },
  { from: [450, 72], to: [520, 72], label: "terbit periode" },
  { from: [700, 72], to: [790, 140], label: "harga + model", d: "M700,72 C750,72 750,140 790,140" },
  { from: [700, 232], to: [790, 168], label: "kapal jatuh tempo", d: "M700,232 C750,232 750,168 790,168" },
  { from: [790, 186], to: [700, 250], label: "input project", back: true, d: "M800,186 C790,262 760,262 700,258" },
  { from: [790, 120], to: [700, 50], label: "arsip estimasi", back: true, d: "M800,118 C790,40 760,40 700,48" },
];

export function IntegrationMap({ counts, modes }: { counts: Record<Key, number>; modes: Record<Key, string> }) {
  return (
    <div>
      <div className="hidden md:block">
        <svg viewBox="0 0 980 300" className="w-full" role="img" aria-label="Diagram aliran data antar spreadsheet">
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--ink-3)" />
            </marker>
            <marker id="arr2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--accent-fg)" />
            </marker>
            <style>{`.flow{stroke-dasharray:6 6;animation:flow 1.2s linear infinite}@keyframes flow{to{stroke-dashoffset:-12}}@media (prefers-reduced-motion:reduce){.flow{animation:none}}`}</style>
          </defs>
          {EDGES.map((e, i) => {
            const d = e.d ?? `M${e.from[0]},${e.from[1]} L${e.to[0]},${e.to[1]}`;
            const mx = (e.from[0] + e.to[0]) / 2;
            const my = e.d ? (e.back ? (e.to[1] < 100 ? 34 : 276) : (e.from[1] + e.to[1]) / 2) : e.from[1] - 10;
            return (
              <g key={i}>
                <path d={d} fill="none" stroke={e.back ? "var(--accent-fg)" : "var(--ink-3)"} strokeWidth={1.5} className="flow" markerEnd={`url(#${e.back ? "arr2" : "arr"})`} />
                <text x={e.d && !e.back ? 745 : mx} y={e.d && !e.back ? (e.from[1] < 150 ? 104 : 200) : my} textAnchor="middle" fontSize={10.5} stroke="var(--surface)" strokeWidth={4} paintOrder="stroke" fill={e.back ? "var(--accent-fg)" : "var(--ink-3)"}>{e.label}</text>
              </g>
            );
          })}
          {NODES.map((n) => {
            const w = n.key === "web" ? 170 : 180;
            const h = n.key === "web" ? 84 : 64;
            const color = n.key === "web" ? "var(--accent-fg)" : `var(--c-${n.key})`;
            const mode = n.key === "web" ? "" : modes[n.key];
            return (
              <g key={n.key} transform={`translate(${n.x},${n.y})`}>
                <rect width={w} height={h} rx={14} fill="var(--surface-2)" stroke={color} strokeOpacity={0.55} />
                <rect x={0} y={0} width={4} height={h} rx={2} fill={color} />
                <text x={16} y={24} fontSize={13} fontWeight={600} fill="var(--ink)">{n.title}</text>
                <text x={16} y={42} fontSize={11} fill="var(--ink-3)">{n.sub}</text>
                {n.key !== "web" && (
                  <text x={16} y={57} fontSize={10.5} fill="var(--ink-2)" className="num">
                    {fmt.n(counts[n.key])} {n.countLabel} · {mode.toUpperCase()}
                  </text>
                )}
                {n.key === "web" && (
                  <text x={16} y={64} fontSize={10.5} fill="var(--accent-fg)">baca live · tulis balik</text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="space-y-2 md:hidden">
        {[
          ["Accurate Live", "harga beli live", "Kalkulator HPP"],
          ["Kalkulator HPP", "terbit periode harga", "Staff Workspace"],
          ["Staff Workspace", "harga terbit + model W3", "Website (estimasi)"],
          ["Client Scoring", "kapal jatuh tempo", "Website (pipeline)"],
          ["Website", "simpan estimasi / input project", "Staff WS & Scoring"],
        ].map(([a, l, b]) => (
          <li key={a + b} className="rounded-xl border border-line px-3 py-2 text-[12.5px]">
            <span className="font-medium">{a}</span> <span className="text-ink-3">→ {l} →</span> <span className="font-medium">{b}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

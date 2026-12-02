import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { SourceKey } from "@/lib/types";

export function Tile({
  children, className, glow, no, title, action, source, as: As = "section",
}: {
  children?: React.ReactNode; className?: string; glow?: boolean; no?: string; title?: React.ReactNode;
  action?: React.ReactNode; source?: SourceKey | SourceKey[]; as?: "section" | "div" | "article";
}) {
  return (
    <As className={cn("tile p-5", glow && "tile-glow", className)}>
      {(no || title || action) && (
        <header className="mb-4 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            {no && <div className="block-no mb-1">{no}</div>}
            {title && <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>}
          </div>
          {source && <SourceTags keys={Array.isArray(source) ? source : [source]} />}
          {action}
        </header>
      )}
      {children}
    </As>
  );
}

const SRC_LABEL: Record<SourceKey, string> = { hpp: "HPP", staff: "Staff WS", accurate: "Accurate", scoring: "Scoring", panel: "Panel" };
export function SourceTags({ keys }: { keys: SourceKey[] }) {
  return (
    <div className="hidden shrink-0 items-center gap-1 sm:flex">
      {keys.map((k) => (
        <span key={k} className="chip !py-0 !text-[10px]" title={`Sumber: ${SRC_LABEL[k]}`}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: `var(--c-${k})` }} />
          {SRC_LABEL[k]}
        </span>
      ))}
    </div>
  );
}

export function PageHeader({ eyebrow, title, desc, actions }: { eyebrow?: string; title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pb-6 pt-6 md:flex-row md:items-end">
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="block-no mb-2">{eyebrow}</div>}
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[34px]">{title}</h1>
        {desc && <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-ink-2">{desc}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({
  label, value, sub, delta, deltaGoodWhen = "down", href, accent,
}: {
  label: string; value: React.ReactNode; sub?: React.ReactNode; delta?: number | null; deltaGoodWhen?: "up" | "down"; href?: string; accent?: string;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-[12px] font-medium text-ink-2">
        {accent && <span className="h-2 w-2 rounded-[3px]" style={{ background: accent }} />}
        {label}
      </div>
      <div className="num mt-2 text-[30px] font-semibold leading-none tracking-[-0.02em]">{value}</div>
      {(sub || delta !== undefined) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-ink-3">
          {delta !== undefined && delta !== null && <Delta v={delta} goodWhen={deltaGoodWhen} />}
          {sub}
        </div>
      )}
    </>
  );
  return href ? (
    <Link href={href} className="tile block p-5">{body}</Link>
  ) : (
    <div className="tile p-5">{body}</div>
  );
}

/** Perubahan dengan ikon + teks (warna tidak berdiri sendiri). Untuk harga: naik = buruk. */
export function Delta({ v, goodWhen = "down", className }: { v: number | null | undefined; goodWhen?: "up" | "down"; className?: string }) {
  if (v === null || v === undefined || Number.isNaN(v)) return <span className="text-ink-3">–</span>;
  const up = v > 0.0005;
  const down = v < -0.0005;
  const good = (up && goodWhen === "up") || (down && goodWhen === "down");
  const bad = (up && goodWhen === "down") || (down && goodWhen === "up");
  const I = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span className={cn("num inline-flex items-center gap-0.5 font-medium", good && "text-good", bad && "text-bad", !good && !bad && "text-ink-3", className)}>
      <I className="h-3.5 w-3.5" strokeWidth={2.25} />
      {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(Math.abs(v * 100))}%
    </span>
  );
}

const LEVEL_STYLE: Record<string, string> = {
  STRATEGIC: "var(--c-strategic)",
  PREFERRED: "var(--c-preferred)",
  REGULAR: "var(--c-regular)",
  "HIGH RISK": "var(--c-risk)",
};
const LEVEL_ICON: Record<string, string> = { STRATEGIC: "⭐", PREFERRED: "✓", REGULAR: "•", "HIGH RISK": "!" };
export function LevelBadge({ level }: { level: string }) {
  const c = LEVEL_STYLE[level] ?? "var(--ink-3)";
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold tracking-wide"
      style={{ color: c, background: `color-mix(in oklab, ${c} 14%, transparent)`, border: `1px solid color-mix(in oklab, ${c} 35%, transparent)` }}
    >
      <span aria-hidden>{LEVEL_ICON[level] ?? "•"}</span>
      {level || "—"}
    </span>
  );
}

export function StatusPill({ tone, children }: { tone: "good" | "warn" | "bad" | "info" | "muted"; children: React.ReactNode }) {
  const c = { good: "var(--good-ink)", warn: "var(--warn)", bad: "var(--bad-ink)", info: "var(--s1)", muted: "var(--ink-3)" }[tone];
  const icon = { good: "●", warn: "▲", bad: "■", info: "◆", muted: "○" }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium" style={{ color: c }}>
      <span aria-hidden className="text-[9px]">{icon}</span>
      {children}
    </span>
  );
}

/** Mini sparkline SVG (tanpa library). */
export function Spark({ data, width = 120, height = 32, color = "var(--s1)", className }: { data: number[]; width?: number; height?: number; color?: string; className?: string }) {
  if (data.length < 2) return <svg width={width} height={height} className={className} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * (width - 4) + 2, height - 3 - ((v - min) / span) * (height - 6)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} className={className} aria-hidden>
      <path d={`${d}L${last[0]},${height}L2,${height}Z`} fill={color} opacity={0.12} />
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill={color} stroke="var(--surface)" strokeWidth={2} />
    </svg>
  );
}

/** Bar horizontal tipis 0–100% (pengganti "█████" di sheet). */
export function Meter({ value, max = 1, color = "var(--accent)", className }: { value: number; max?: number; color?: string; className?: string }) {
  const p = Math.max(0, Math.min(1, value / max));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)}>
      <div className="h-full rounded-full" style={{ width: `${p * 100}%`, background: color }} />
    </div>
  );
}

export function ScoreRing({ score, size = 112, color = "var(--accent)" }: { score: number; size?: number; color?: string }) {
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, (score - 1) / 4));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Skor ${score.toFixed(2)} dari 5`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--surface-3)" strokeWidth={8} fill="none" />
      <circle
        cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={8} fill="none" strokeLinecap="round"
        strokeDasharray={`${c * p} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ filter: `drop-shadow(0 0 8px color-mix(in oklab, ${color} 60%, transparent))` }}
      />
      <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" fill="var(--ink)" fontSize={size * 0.24} fontWeight={600} className="num">
        {score.toFixed(2).replace(".", ",")}
      </text>
      <text x="50%" y="68%" textAnchor="middle" fill="var(--ink-3)" fontSize={10}>dari 5</text>
    </svg>
  );
}

export function DemoBanner({ modes }: { modes: { key: string; mode: string; error?: string }[] }) {
  const demo = modes.filter((m) => m.mode !== "live");
  if (!demo.length) return null;
  const err = demo.filter((m) => m.mode === "error");
  return (
    <div className="no-print mb-2 mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-[color-mix(in_oklab,var(--warn)_35%,transparent)] bg-[color-mix(in_oklab,var(--warn)_7%,transparent)] px-4 py-2.5 text-[12.5px] text-ink-2">
      <span className="font-semibold" style={{ color: "var(--warn)" }}>▲ MODE DEMO</span>
      <span>
        {err.length
          ? `Gagal membaca ${err.map((e) => e.key).join(", ")} — menampilkan data sintetis.`
          : "Data sintetis (bukan data perusahaan). Isi kredensial Google di env untuk terhubung live ke spreadsheet."}
      </span>
      <Link href="/integrasi" className="ml-auto font-medium text-accent-fg hover:underline">Cara menghubungkan →</Link>
    </div>
  );
}

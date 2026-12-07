import Link from "next/link";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/format";

/* ───────── plat & judul ───────── */
export function Plate({
  no, title, action, children, className, flat, bodyClassName,
}: {
  no?: string; title?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode; className?: string; flat?: boolean; bodyClassName?: string;
}) {
  return (
    <section className={cn(flat ? "plate-flat" : "plate", "min-w-0", className)}>
      {(no || title || action) && (
        <header className="flex items-start gap-3 border-b border-rule px-4 py-3">
          <div className="min-w-0 flex-1">
            {no && <div className="mono text-[10px] uppercase tracking-[0.16em] text-ink-3">{no}</div>}
            {title && <h2 className="mt-0.5 text-[15px] font-semibold leading-snug tracking-tight">{title}</h2>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Dim({ children, left, className }: { children: React.ReactNode; left?: boolean; className?: string }) {
  return <div className={cn("dim", left && "dim-left", className)}>{children}</div>;
}

export function PageTitle({ no, title, desc, actions }: { no: string; title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="pb-5 pt-7">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1">
          <div className="mono text-[10.5px] uppercase tracking-[0.18em] text-accent">{no}</div>
          <h1 className="display mt-1.5 text-[44px] uppercase sm:text-[56px]">{title}</h1>
        </div>
        {actions && <div className="no-print flex flex-wrap items-center gap-2 pb-1.5">{actions}</div>}
      </div>
      {desc && <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-ink-2">{desc}</p>}
      <div className="waterline mt-4" aria-hidden />
    </div>
  );
}

/* ───────── angka & chip ───────── */
export function Stat({ label, value, unit, sub, tone, icon, href }: { label: string; value: React.ReactNode; unit?: string; sub?: React.ReactNode; tone?: "bad" | "warn" | "good" | "accent"; icon?: IconName; href?: string }) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-[11.5px] font-medium text-ink-2">
        {icon && <Icon name={icon} size={16} className="text-ink-3" />}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={cn("display num text-[44px]", tone === "bad" && "text-bad", tone === "warn" && "text-warn", tone === "good" && "text-good", tone === "accent" && "text-accent")}>{value}</span>
        {unit && <span className="mono text-[11px] uppercase tracking-wider text-ink-3">{unit}</span>}
      </div>
      {sub && <div className="mt-1.5 text-[12px] leading-snug text-ink-3">{sub}</div>}
    </>
  );
  const cls = "plate block p-4 transition-colors hover:bg-plate-2";
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function Chip({ tone, children, icon, className }: { tone?: "good" | "warn" | "bad" | "info" | "ink"; children: React.ReactNode; icon?: IconName; className?: string }) {
  return (
    <span className={cn("chip", className)} data-tone={tone}>
      {icon && <Icon name={icon} size={12} strokeWidth={1.8} />}
      {children}
    </span>
  );
}

/** Perubahan + ikon + teks (warna tidak berdiri sendiri). Untuk biaya/harga: naik = buruk. */
export function Delta({ v, goodWhen = "down", className, digits = 1 }: { v: number | null | undefined; goodWhen?: "up" | "down" | "neutral"; className?: string; digits?: number }) {
  if (v === null || v === undefined || Number.isNaN(v)) return <span className="text-ink-3">–</span>;
  const up = v > 0.0005;
  const down = v < -0.0005;
  const good = goodWhen !== "neutral" && ((up && goodWhen === "up") || (down && goodWhen === "down"));
  const bad = goodWhen !== "neutral" && ((up && goodWhen === "down") || (down && goodWhen === "up"));
  return (
    <span className={cn("num mono inline-flex items-center gap-0.5 text-[12px] font-medium", good && "text-good", bad && "text-bad", !good && !bad && "text-ink-3", className)}>
      {up || down ? <Icon name={up ? "arrow-up" : "arrow-down"} size={12} strokeWidth={2} /> : <span className="w-3 text-center">=</span>}
      {new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(Math.abs(v * 100))}%
    </span>
  );
}

export function Meter({ value, max = 1, tone, className }: { value: number; max?: number; tone?: string; className?: string }) {
  const p = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <div className={cn("h-[5px] w-full bg-plate-3", className)} role="img" aria-label={`${Math.round(p * 100)}%`}>
      <div className="h-full" style={{ width: `${p * 100}%`, background: tone ?? "var(--ink)" }} />
    </div>
  );
}

/* ───────── status ───────── */
const STATUS_TONE: [RegExp, "good" | "warn" | "bad" | "info"][] = [
  [/^TINJAU/i, "warn"],
  [/^PASS - harga pasar/i, "good"],
  [/^PASS/i, "info"],
  [/^LIVE|^TERBARU/i, "good"],
  [/^KARANTINA/i, "warn"],
  [/^MANUAL/i, "info"],
];
export function StatusChip({ status }: { status: string }) {
  const tone = STATUS_TONE.find(([re]) => re.test(status))?.[1];
  const label = status.replace(/^PASS - /i, "").replace(/^TINJAU - /i, "tinjau · ");
  return <Chip tone={tone} icon={tone === "warn" ? "warn" : tone === "good" ? "check" : undefined}>{label || "—"}</Chip>;
}

/* ───────── tangga harga: HPP → minimum → buka → acuan di atas pita pasar ───────── */
export function PriceLadder({
  hpp, min, buka, acuan, capLo, capHi, rb, width = 168, height = 26, className,
}: {
  hpp: number | null; min: number | null; buka: number | null; acuan: number | null; capLo?: number | null; capHi?: number | null; rb?: number | null; width?: number; height?: number; className?: string;
}) {
  const vals = [hpp, min, buka, acuan, capLo, capHi, rb].filter((v): v is number => typeof v === "number" && v > 0);
  if (vals.length < 2) return <span className="text-ink-3">–</span>;
  const lo = Math.min(...vals) * 0.97;
  const hi = Math.max(...vals) * 1.03;
  const pad = 6;
  const x = (v: number) => pad + ((v - lo) / (hi - lo || 1)) * (width - pad * 2);
  const cy = height / 2;
  const tip = `HPP ${fmt.n(hpp)} · min ${fmt.n(min)} · buka ${fmt.n(buka)} · acuan ${fmt.n(acuan)}${rb ? ` · median pasar ${fmt.n(rb)}` : ""}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} role="img" aria-label={tip}>
      <title>{tip}</title>
      <line x1={pad} x2={width - pad} y1={cy} y2={cy} stroke="var(--rule-2)" strokeWidth={1} />
      {capLo != null && capHi != null && capHi > capLo && <rect x={x(capLo)} y={cy - 6} width={Math.max(2, x(capHi) - x(capLo))} height={12} fill="var(--sea)" fillOpacity={0.2} stroke="var(--sea)" strokeOpacity={0.5} />}
      {rb ? <line x1={x(rb)} x2={x(rb)} y1={cy - 8} y2={cy + 8} stroke="var(--sea)" strokeWidth={1.5} /> : null}
      {hpp ? <rect x={x(hpp) - 2.5} y={cy - 2.5} width={5} height={5} fill="var(--ink)" /> : null}
      {min ? <line x1={x(min)} x2={x(min)} y1={cy - 7} y2={cy + 7} stroke="var(--accent)" strokeWidth={2} /> : null}
      {buka ? <circle cx={x(buka)} cy={cy} r={3} fill="var(--plate)" stroke="var(--ink)" strokeWidth={1.4} /> : null}
      {acuan ? <path d={`M${x(acuan)} ${cy - 6.5}l5 6.500-5 6.500-5-6.500z`} fill="var(--accent)" /> : null}
    </svg>
  );
}

export function LadderLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-2">
      <span className="inline-flex items-center gap-1.5"><i className="inline-block h-1.5 w-1.5 bg-ink" />HPP</span>
      <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-0.5 bg-accent" />minimum</span>
      <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full border-[1.4px] border-ink bg-plate" />buka</span>
      <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-2 rotate-45 bg-accent" />acuan</span>
      <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-4 border border-sea/50 bg-sea/20" />pita pasar (bersaing–batas atas)</span>
    </div>
  );
}

/* ───────── kelompok biaya HPP ─────────
   Urutan warna divalidasi (validate_palette) untuk permukaan terang #f6f3ea & gelap #0e1923.
   Segmen juga punya pemisah, legenda berlabel + persen, dan ikon per grup (pengkodean sekunder). */
export const GROUPS: Record<string, { color: string; icon: IconName; order: number }> = {
  "Tenaga kerja": { color: "var(--s1)", icon: "helmet", order: 1 },
  Consumable: { color: "var(--s5)", icon: "rod", order: 2 },
  "Alat & energi": { color: "var(--s6)", icon: "bolt", order: 3 },
  Material: { color: "var(--s7)", icon: "plate", order: 4 },
  "Jasa vendor": { color: "var(--s4)", icon: "box", order: 5 },
  Overhead: { color: "var(--s3)", icon: "building", order: 6 },
  Depresiasi: { color: "var(--s8)", icon: "gauge", order: 7 },
};
export const groupOf = (k: string) => GROUPS[k] ?? { color: "var(--ink-3)", icon: "layers" as IconName, order: 99 };

/* ───────── komposisi HPP sebagai penampang lambung ───────── */
export function HullStack({ parts, total }: { parts: { label: string; value: number }[]; total?: number }) {
  const sum = total ?? parts.reduce((s, p) => s + p.value, 0);
  if (!sum) return <div className="text-[13px] text-ink-3">Tidak ada komponen biaya.</div>;
  const sorted = [...parts].filter((p) => p.value > 0).sort((a, b) => groupOf(a.label).order - groupOf(b.label).order);
  const X0 = 14;
  const X1 = 346;
  let acc = X0;
  const hull = "M14 30H344Q357 30 351 45L331 98Q328 106 318 106H50Q40 106 36 96L14 30Z";
  return (
    <div>
      <svg viewBox="0 0 372 124" className="w-full" role="img" aria-label="Komposisi HPP per kelompok biaya">
        <defs>
          <clipPath id="hull-clip"><path d={hull} /></clipPath>
        </defs>
        <g clipPath="url(#hull-clip)">
          {sorted.map((p, i) => {
            const w = ((X1 - X0) * p.value) / sum;
            const seg = (
              <g key={p.label}>
                <rect x={acc} y={28} width={w + 0.5} height={80} fill={groupOf(p.label).color} fillOpacity={0.92}>
                  <title>{`${p.label}: ${fmt.rp(p.value)} (${fmt.pct(p.value / sum, false)})`}</title>
                </rect>
                {i > 0 && <line x1={acc} x2={acc} y1={28} y2={108} stroke="var(--plate)" strokeWidth={1.5} />}
              </g>
            );
            acc += w;
            return seg;
          })}
          {/* garis air */}
          <path d="M14 78q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0" fill="none" stroke="var(--plate)" strokeOpacity={0.55} strokeWidth={1.3} />
        </g>
        <path d={hull} fill="none" stroke="var(--ink)" strokeWidth={1.6} />
        <path d="M60 30V14h58V30M118 30V20h28V30M84 14V6h10v8" fill="none" stroke="var(--ink)" strokeWidth={1.4} />
        <path d="M14 117h332M14 113v8M346 113v8" stroke="var(--ink-3)" strokeWidth={1} />
        <text x={180} y={122.500} textAnchor="middle" fontSize={8} fontFamily="var(--font-mono)" letterSpacing={1} fill="var(--ink-3)">100% = {fmt.rp(sum)}</text>
      </svg>
      <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {sorted.map((p) => {
          const g = groupOf(p.label);
          return (
            <li key={p.label} className="flex items-center gap-2 text-[12.5px]">
              <i className="h-2.5 w-2.5 shrink-0" style={{ background: g.color }} />
              <Icon name={g.icon} size={15} className="shrink-0 text-ink-3" />
              <span className="flex-1 truncate">{p.label}</span>
              <span className="num mono text-ink-2">{fmt.n(p.value)}</span>
              <span className="num mono w-12 text-right text-ink-3">{fmt.pct(p.value / sum, false)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ───────── pesan & kosong ───────── */
export function ModeBanner({ items }: { items: { name: string; mode: string; error?: string }[] }) {
  const bad = items.filter((i) => i.mode !== "live");
  if (!bad.length) return null;
  const err = bad.filter((i) => i.mode === "error");
  return (
    <div className="no-print mb-1 mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border border-[color-mix(in_oklab,var(--warn)_50%,transparent)] bg-[color-mix(in_oklab,var(--warn)_8%,transparent)] px-3.5 py-2.5 text-[12.5px] text-ink-2">
      <Icon name="warn" size={15} className="text-warn" />
      <b className="mono text-[11px] uppercase tracking-wider text-warn">{err.length ? "Gagal membaca sumber" : "Mode demo"}</b>
      <span>
        {err.length ? `${err.map((e) => `${e.name}: ${e.error ?? "galat"}`).join(" · ")} — menampilkan data sintetis.` : "Data sintetis, bukan data perusahaan. Isi kredensial Google & ID spreadsheet di environment untuk terhubung ke Kalkulator HPP."}
      </span>
      <Link href="/panel/integrasi" className="ml-auto inline-flex items-center gap-1 font-medium text-accent hover:underline">Cara menghubungkan<Icon name="arrow-ne" size={13} /></Link>
    </div>
  );
}

export function Empty({ icon = "info", title, children }: { icon?: IconName; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon name={icon} size={28} className="text-ink-3" />
      <div className="text-[14px] font-semibold">{title}</div>
      {children && <div className="max-w-md text-[13px] text-ink-2">{children}</div>}
    </div>
  );
}

export function TitleBlock({ cells }: { cells: { k: string; v: React.ReactNode; mono?: boolean }[] }) {
  return (
    <div className="no-print mt-10 grid grid-cols-2 border border-rule-2 bg-plate text-[12px] sm:grid-cols-4">
      {cells.map((c, i) => (
        <div key={c.k} className={cn("min-w-0 px-3.5 py-2.5", i > 0 && "border-l border-rule", i >= 2 && "max-sm:border-t")}>
          <div className="mono text-[9.5px] uppercase tracking-[0.16em] text-ink-3">{c.k}</div>
          <div className={cn("mt-0.5 truncate font-medium", c.mono && "mono text-[11.5px]")}>{c.v}</div>
        </div>
      ))}
    </div>
  );
}

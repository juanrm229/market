"use client";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
  ReferenceLine,
} from "recharts";
import { fmt } from "@/lib/format";

/* Spesifikasi mark: garis 2px, ujung bar membulat 4px, grid tipis, sumbu resesif,
   tooltip selalu ada. Warna kategori mengikuti urutan tetap (--s1..--s8). */

const axis = { stroke: "var(--axis)", tick: { fill: "var(--ink-3)", fontSize: 11 }, tickLine: false, axisLine: false } as const;

type Fmt = (v: number) => string;

function Tip({ active, payload, label, valueFmt, labelFmt }: { active?: boolean; payload?: { name: string; value: number; color: string; payload: Record<string, unknown> }[]; label?: string | number; valueFmt: Fmt; labelFmt?: (l: string | number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line-2 bg-surface px-3 py-2 text-[12px] shadow-xl">
      <div className="mb-1 font-medium text-ink">{labelFmt ? labelFmt(label ?? "") : label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-ink-2">
          <span className="h-2 w-2 rounded-[3px]" style={{ background: p.color }} />
          <span className="flex-1">{p.name}</span>
          <span className="num font-medium text-ink">{valueFmt(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function AreaTrend({
  data, x, y, name, color = "var(--s1)", height = 220, valueFmt = fmt.rpc, xFmt = fmt.month, avg,
}: {
  data: Record<string, string | number>[]; x: string; y: string; name: string; color?: string; height?: number; valueFmt?: Fmt; xFmt?: (v: string) => string; avg?: number;
}) {
  const id = `g-${y}-${name.replace(/\W/g, "")}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity={0.35} />
            <stop offset="1" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey={x} {...axis} tickFormatter={(v) => xFmt(String(v))} minTickGap={24} />
        <YAxis {...axis} width={64} tickFormatter={(v) => valueFmt(Number(v))} />
        {avg !== undefined && <ReferenceLine y={avg} stroke="var(--ink-3)" strokeDasharray="4 4" label={{ value: "rata-rata", fill: "var(--ink-3)", fontSize: 10, position: "insideTopRight" }} />}
        <Tooltip cursor={{ stroke: "var(--line-2)" }} content={<Tip valueFmt={valueFmt} labelFmt={(l) => xFmt(String(l))} />} />
        <Area type="monotone" dataKey={y} name={name} stroke={color} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function GroupedBars({
  data, x, series, height = 220, valueFmt = fmt.n, xFmt = fmt.month,
}: {
  data: Record<string, string | number>[]; x: string; series: { key: string; name: string; color: string }[]; height?: number; valueFmt?: Fmt; xFmt?: (v: string) => string;
}) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-[12px] text-ink-2">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey={x} {...axis} tickFormatter={(v) => xFmt(String(v))} minTickGap={16} />
          <YAxis {...axis} width={36} allowDecimals={false} tickFormatter={(v) => valueFmt(Number(v))} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<Tip valueFmt={valueFmt} labelFmt={(l) => xFmt(String(l))} />} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={18} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Columns({
  data, x, y, name, color = "var(--s1)", height = 200, valueFmt = fmt.n, highlightKeys, highlightColor = "var(--s8)",
}: {
  data: Record<string, string | number>[]; x: string; y: string; name: string; color?: string; height?: number; valueFmt?: Fmt; highlightKeys?: string[]; highlightColor?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="18%">
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey={x} {...axis} interval={0} fontSize={10} />
        <YAxis {...axis} width={44} tickFormatter={(v) => valueFmt(Number(v))} />
        <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<Tip valueFmt={valueFmt} />} />
        <Bar dataKey={y} name={name} fill={color} radius={[4, 4, 0, 0]}>
          {highlightKeys && data.map((d, i) => <Cell key={i} fill={highlightKeys.includes(String(d[x])) ? highlightColor : color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Sebaran HPP vs harga acuan (markup), satu seri. */
export function MarkupScatter({ data, height = 260 }: { data: { x: number; y: number; z: number; label: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <CartesianGrid stroke="var(--grid)" />
        <XAxis type="number" dataKey="x" name="HPP" scale="log" domain={["auto", "auto"]} {...axis} tickFormatter={(v) => fmt.rpc(Number(v))} />
        <YAxis type="number" dataKey="y" name="Markup" {...axis} width={44} tickFormatter={(v) => `${Math.round(Number(v) * 100)}%`} />
        <ZAxis dataKey="z" range={[40, 40]} />
        <ReferenceLine y={0.15} stroke="var(--serious)" strokeDasharray="4 4" label={{ value: "markup minimum 15%", fill: "var(--ink-3)", fontSize: 10, position: "insideBottomRight" }} />
        <Tooltip
          cursor={{ strokeDasharray: "3 3", stroke: "var(--line-2)" }}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as { x: number; y: number; label: string } | undefined;
            if (!active || !p) return null;
            return (
              <div className="rounded-xl border border-line-2 bg-surface px-3 py-2 text-[12px] shadow-xl">
                <div className="mb-1 max-w-[240px] font-medium">{p.label}</div>
                <div className="text-ink-2">HPP <span className="num text-ink">{fmt.rp(p.x)}</span></div>
                <div className="text-ink-2">Markup <span className="num text-ink">{fmt.pct(p.y, false)}</span></div>
              </div>
            );
          }}
        />
        <Scatter data={data} fill="var(--s7)" fillOpacity={0.75} stroke="var(--surface)" strokeWidth={1} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

/** Garis riwayat harga satu material (step-ish). */
export function PriceHistory({ data, height = 220 }: { data: { tgl: string; harga: number; vendor: string }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="ph" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--s2)" stopOpacity={0.3} />
            <stop offset="1" stopColor="var(--s2)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="tgl" {...axis} tickFormatter={(v) => fmt.dateShort(String(v))} minTickGap={30} />
        <YAxis {...axis} width={70} domain={["auto", "auto"]} tickFormatter={(v) => fmt.rpc(Number(v))} />
        <Tooltip
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as { tgl: string; harga: number; vendor: string } | undefined;
            if (!active || !p) return null;
            return (
              <div className="rounded-xl border border-line-2 bg-surface px-3 py-2 text-[12px] shadow-xl">
                <div className="font-medium">{fmt.date(p.tgl)}</div>
                <div className="num text-ink">{fmt.rp(p.harga)}</div>
                <div className="text-ink-3">{p.vendor}</div>
              </div>
            );
          }}
        />
        <Area type="stepAfter" dataKey="harga" stroke="var(--s2)" strokeWidth={2} fill="url(#ph)" dot={{ r: 4, fill: "var(--s2)", stroke: "var(--surface)", strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

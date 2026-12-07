"use client";
import { Chip, Delta, Plate } from "@/components/ui/kit";
import { fmt } from "@/lib/format";
import type { Impact, Mover } from "@/lib/hpp/model";

function Movers({ title, rows }: { title: string; rows: Mover[] }) {
  if (!rows.length) return null;
  return (
    <div>
      <div className="mono mb-1 text-[10px] uppercase tracking-[0.14em] text-ink-3">{title}</div>
      <ul className="divide-y divide-rule border-y border-rule">
        {rows.slice(0, 6).map((m) => (
          <li key={m.kode} className="flex items-center gap-2 py-1.5 text-[12.5px]">
            <span className="mono w-16 shrink-0 text-ink-3">{m.kode}</span>
            <span className="min-w-0 flex-1 truncate">{m.pekerjaan}</span>
            <span className="mono num text-ink-3">{fmt.n(m.from)}→{fmt.n(m.to)}</span>
            <Delta v={m.pct} className="w-16 justify-end" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Dampak what-if: berapa pekerjaan berubah, kategori mana, dan pekerjaan yang paling bergeser. */
export function ImpactPanel({ impact, busy, empty }: { impact: Impact | null; busy?: boolean; empty?: string }) {
  if (!impact) return <Plate no="Dampak" title="Pratinjau dampak"><p className="text-[13px] text-ink-3">{empty ?? "Ubah nilai untuk melihat dampaknya ke seluruh database HPP."}</p></Plate>;
  const none = impact.hppChanged === 0 && impact.acuanChanged === 0;
  return (
    <Plate no="Dampak" title="Pratinjau dampak" action={busy ? <Chip>menghitung…</Chip> : none ? <Chip>tidak ada perubahan</Chip> : <Chip tone="info">{fmt.n(impact.hppChanged)} HPP berubah</Chip>} className={busy ? "opacity-70" : ""}>
      {none ? (
        <p className="text-[13px] text-ink-3">Perubahan ini tidak menggeser HPP maupun harga acuan pekerjaan mana pun.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-px border border-rule-2 bg-rule-2 text-center">
            {[["HPP", impact.hppChanged], ["Minimum", impact.minChanged], ["Acuan", impact.acuanChanged]].map(([k, v]) => (
              <div key={k as string} className="bg-plate p-2.5">
                <div className="display num text-[28px]">{v}</div>
                <div className="mono text-[9.5px] uppercase tracking-[0.14em] text-ink-3">{k} berubah / {impact.total}</div>
              </div>
            ))}
          </div>
          {(impact.tinjauBefore !== impact.tinjauAfter || impact.statusFlips.length > 0) && (
            <div className="text-[12.5px] text-ink-2">
              Status <b>TINJAU</b>: {impact.tinjauBefore} → <b className={impact.tinjauAfter > impact.tinjauBefore ? "text-warn" : "text-good"}>{impact.tinjauAfter}</b>
              {impact.statusFlips.slice(0, 3).map((f) => (
                <div key={f.kode} className="mt-0.5 truncate text-[11.5px] text-ink-3"><span className="mono">{f.kode}</span> {f.pekerjaan}: {f.from.replace(/^PASS - /, "")} → {f.to.replace(/^PASS - /, "")}</div>
              ))}
            </div>
          )}
          <table className="tbl">
            <thead><tr><th>Kategori</th><th className="text-right">HPP naik/turun</th><th className="text-right">Rata-rata HPP</th><th className="text-right">Rata-rata acuan</th></tr></thead>
            <tbody>
              {impact.categories.filter((c) => c.hppUp || c.hppDown || c.acuanChanged).map((c) => (
                <tr key={c.kategori}>
                  <td>{c.kategori}</td>
                  <td className="mono num text-right">{c.hppUp}↑ {c.hppDown}↓</td>
                  <td className="text-right"><Delta v={c.hppAvg} /></td>
                  <td className="text-right"><Delta v={c.acuanAvg} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <Movers title="HPP paling bergeser" rows={impact.hppMovers} />
          <Movers title="Harga acuan paling bergeser" rows={impact.acuanMovers} />
        </div>
      )}
    </Plate>
  );
}

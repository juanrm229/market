"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons/Icon";
import { Chip, Plate } from "@/components/ui/kit";
import { ImpactPanel } from "@/components/hpp/ImpactPanel";
import { applyParameters, previewParams } from "@/app/actions";
import { fmt } from "@/lib/format";
import type { Impact } from "@/lib/hpp/model";
import type { LogRow } from "@/lib/hpp/store";
import type { ParamView } from "@/lib/hpp/service";

type P = Omit<ParamView, "cell">;
const toIso = (n: number) => new Date((n - 25569) * 86400_000).toISOString().slice(0, 10);
const toSerial = (iso: string) => Math.floor(Date.parse(iso + "T00:00:00Z") / 86400_000) + 25569;
const toInput = (p: P, v: number) => (p.kind === "percent" ? String(+(v * 100).toFixed(4)) : p.kind === "date" ? toIso(v) : String(+v.toFixed(6)));
const fromInput = (p: P, s: string): number | null => {
  if (!s.trim()) return null;
  if (p.kind === "date") return /^\d{4}-\d{2}-\d{2}$/.test(s) ? toSerial(s) : null;
  const n = Number(s.replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return p.kind === "percent" ? n / 100 : n;
};
const show = (p: P, v: number) => (p.kind === "percent" ? fmt.pct(v, false) : p.kind === "date" ? fmt.date(toIso(v)) : fmt.n2(v).replace(/,00$/, ""));

export function ParamEditor({ params, log, canEdit }: { params: P[]; log: LogRow[]; canEdit: boolean }) {
  const [tab, setTab] = useState<"edit" | "log">("edit");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [reason, setReason] = useState("");
  const [impact, setImpact] = useState<Impact | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, startPreview] = useTransition();
  const [saving, startSave] = useTransition();
  const seq = useRef(0);

  // nilai yang diedit → peta key → angka (null = kembalikan ke bawaan)
  const edits = useMemo(() => {
    const e: Record<string, number | null> = {};
    for (const p of params) {
      const s = draft[p.key];
      if (s === undefined) continue;
      const v = fromInput(p, s);
      if (v === null) continue;
      if (Math.abs(v - p.value) < 1e-12) continue;
      e[p.key] = Math.abs(v - p.base) < 1e-12 ? null : v;
    }
    return e;
  }, [draft, params]);
  const nDirty = Object.keys(edits).length;

  useEffect(() => {
    if (!nDirty) { setImpact(null); return; }
    const id = ++seq.current;
    const t = setTimeout(() => {
      startPreview(async () => {
        const r = await previewParams(edits);
        if (id === seq.current && r.ok) setImpact(r.impact);
      });
    }, 550);
    return () => clearTimeout(t);
  }, [edits, nDirty]);

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const m = new Map<string, P[]>();
    for (const p of params) {
      if (t && !`${p.label} ${p.key} ${p.note} ${p.group}`.toLowerCase().includes(t)) continue;
      (m.get(p.group) ?? m.set(p.group, []).get(p.group)!).push(p);
    }
    return [...m];
  }, [params, q]);

  const apply = () =>
    startSave(async () => {
      const r = await applyParameters(edits, reason);
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) { setDraft({}); setReason(""); setImpact(null); }
    });

  const nOver = params.filter((p) => p.overridden).length;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="min-w-0">
        <div className="no-print mb-3 flex flex-wrap items-center gap-2">
          <div className="flex border border-rule-2">
            {([["edit", "Parameter"], ["log", `Riwayat (${log.length})`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={`px-3.5 py-1.5 text-[12.5px] ${tab === k ? "bg-ink text-paper" : "text-ink-2 hover:bg-plate-2"}`}>{l}</button>
            ))}
          </div>
          {tab === "edit" && (
            <div className="relative">
              <Icon name="search" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari parameter…" className="input w-60 pl-8" aria-label="Cari parameter" />
            </div>
          )}
          <span className="ml-auto text-[12px] text-ink-3">{nOver} parameter berbeda dari Kalkulator HPP</span>
        </div>

        {tab === "log" ? (
          <Plate no="Jejak" title="Riwayat perubahan parameter" bodyClassName="p-0">
            {log.length === 0 ? <p className="p-4 text-[13px] text-ink-3">Belum ada perubahan.</p> : (
              <table className="tbl">
                <thead><tr><th>Waktu</th><th>Oleh</th><th>Parameter</th><th>Dari → ke</th><th>Alasan</th></tr></thead>
                <tbody>
                  {log.map((l, i) => (
                    <tr key={i}>
                      <td className="mono whitespace-nowrap text-[11.5px]">{l.waktu}</td>
                      <td className="text-[12px]">{l.oleh}<div className="text-[10.5px] text-ink-3">{l.level}</div></td>
                      <td>{l.nama}</td>
                      <td className="mono whitespace-nowrap text-[12px]">{l.dari} → <b>{l.ke}</b></td>
                      <td className="max-w-[240px] text-[12px] text-ink-2">{l.alasan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Plate>
        ) : (
          <div className="space-y-4">
            {groups.map(([g, items], gi) => (
              <Plate key={g} no={`Grup ${String(gi + 1).padStart(2, "0")}`} title={g} bodyClassName="p-0">
                <ul className="divide-y divide-rule">
                  {items.map((p) => {
                    const cur = draft[p.key] ?? toInput(p, p.value);
                    const dirty = p.key in edits;
                    return (
                      <li key={p.key} className="grid items-center gap-x-4 gap-y-1 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_170px_150px]">
                        <label htmlFor={`p-${p.key}`} className="min-w-0">
                          <div className="flex items-center gap-2 text-[13px] font-medium">
                            <span className="truncate">{p.label}</span>
                            {p.jenis === "KEBIJAKAN" && <Chip tone="info">kebijakan</Chip>}
                            {p.jenis === "AKTUAL" && <Chip>aktual</Chip>}
                            {p.overridden && !dirty && <Chip tone="warn" icon="edit">draf</Chip>}
                          </div>
                          <div className="mono truncate text-[10.5px] text-ink-3" title={p.note}>{p.key}{p.note ? ` · ${p.note}` : ""}</div>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id={`p-${p.key}`}
                            type={p.kind === "date" ? "date" : "text"}
                            inputMode={p.kind === "date" ? undefined : "decimal"}
                            value={cur}
                            disabled={!canEdit}
                            data-dirty={dirty}
                            onChange={(e) => setDraft((d) => ({ ...d, [p.key]: e.target.value }))}
                            className="input input-sig mono num w-full text-right"
                          />
                          <span className="mono w-9 text-[11px] text-ink-3">{p.kind === "percent" ? "%" : p.unit}</span>
                        </div>
                        <div className="mono text-right text-[11px] text-ink-3">
                          {p.overridden || dirty ? <>asli {show(p, p.base)}</> : p.baseline !== null ? <>baseline {show(p, p.baseline)}</> : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Plate>
            ))}
            {groups.length === 0 && <Plate><p className="text-[13px] text-ink-3">Tidak ada parameter yang cocok.</p></Plate>}
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <ImpactPanel impact={impact} busy={busy} />
        {canEdit ? (
          <Plate no="Terapkan" title="Simpan ke draf harga">
            <label className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3" htmlFor="alasan">Alasan perubahan</label>
            <textarea id="alasan" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="mis. Solar naik per 1 Des (Pertamina)" className="input h-auto w-full py-2" />
            <button className="btn btn-accent mt-3 w-full" disabled={!nDirty || reason.trim().length < 5 || saving} onClick={apply}>
              <Icon name="save" size={16} />{saving ? "Menyimpan…" : nDirty ? `Terapkan ${nDirty} perubahan` : "Belum ada perubahan"}
            </button>
            {nDirty > 0 && <button className="btn btn-sm mt-2 w-full" onClick={() => setDraft({})}><Icon name="reset" size={14} />Batalkan semua</button>}
            {msg && <p className={`mt-3 text-[12.5px] ${msg.ok ? "text-good" : "text-bad"}`} role="status">{msg.text}</p>}
            <p className="mt-3 text-[11.5px] leading-relaxed text-ink-3">Draf tidak mengubah harga yang dipakai Staff. Hanya Lead Marketing yang dapat menerbitkan periode baru di menu Harga Jual.</p>
          </Plate>
        ) : (
          <Plate><p className="text-[13px] text-ink-2">Level Anda hanya dapat melihat parameter.</p></Plate>
        )}
      </aside>
    </div>
  );
}

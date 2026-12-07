"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Icon } from "@/components/icons/Icon";
import { Chip, Delta, Plate, Stat } from "@/components/ui/kit";
import { ImpactPanel } from "@/components/hpp/ImpactPanel";
import { Chips, FilterBar, VirtualTable, type Column } from "@/components/ui/VirtualTable";
import { changeConsumable, previewResource, syncFromAccurate } from "@/app/actions";
import { fmt } from "@/lib/format";
import { serialToIsoLite } from "@/components/hpp/date";
import type { Impact } from "@/lib/hpp/model";
import type { ResourceView } from "@/lib/hpp/service";

const TONE: Record<string, "good" | "warn" | "bad" | "info" | undefined> = { LIVE: "good", MANUAL: "info", KARANTINA: "warn", "TANPA REFERENSI": "bad", TURUNAN: undefined };
const ICON = { LIVE: "cloud", MANUAL: "lock", KARANTINA: "warn", "TANPA REFERENSI": "unlock", TURUNAN: "flow" } as const;

export function ConsumableBoard({ rows, canEdit, canSync, accurateReady, lastSync }: { rows: ResourceView[]; canEdit: boolean; canSync: boolean; accurateReady: boolean; lastSync: string }) {
  const [state, setState] = useState("ALL");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<ResourceView | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; missing?: string[] } | null>(null);
  const [syncing, startSync] = useTransition();

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    rows.forEach((r) => (m[r.state] = (m[r.state] ?? 0) + 1));
    return m;
  }, [rows]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => (state === "ALL" || r.state === state) && (!t || `${r.code} ${r.name} ${r.ref} ${r.section}`.toLowerCase().includes(t)));
  }, [rows, state, q]);

  const sync = () =>
    startSync(async () => {
      const r = await syncFromAccurate();
      setMsg({ ok: r.ok, text: r.message, missing: r.ok ? r.summary.missing : undefined });
    });

  const cols: Column<ResourceView>[] = [
    { key: "c", header: "Kode", width: "92px", sort: (r) => r.code, render: (r) => <span className="mono text-[12px] text-ink-2">{r.code}</span> },
    {
      key: "n", header: "Consumable", width: "minmax(220px,2fr)", sort: (r) => r.name,
      render: (r) => (
        <div className="min-w-0">
          <div className="truncate font-medium">{r.name}</div>
          <div className="truncate text-[11.5px] text-ink-3">{r.section}{r.ref ? ` · Accurate: ${r.ref}` : ""}</div>
        </div>
      ),
    },
    { key: "u", header: "Satuan beli", width: "92px", render: (r) => <span className="text-ink-3">{r.unitBuy || "–"}</span> },
    { key: "used", header: "Harga dipakai", width: "118px", align: "right", sort: (r) => r.used, render: (r) => <b className="mono">{fmt.n(r.used)}</b> },
    { key: "live", header: "Accurate", width: "112px", align: "right", sort: (r) => r.live, render: (r) => <span className="mono">{fmt.n(r.live)}</span> },
    { key: "man", header: "Manual", width: "112px", align: "right", sort: (r) => r.manual, render: (r) => <span className="mono text-ink-2">{fmt.n(r.manual)}</span> },
    { key: "diff", header: "Selisih", width: "88px", align: "right", sort: (r) => r.diff, render: (r) => <Delta v={r.diff} /> },
    { key: "date", header: "Tgl faktur", width: "100px", render: (r) => <span className="mono text-[11.5px] text-ink-3">{fmt.dateShort(serialToIsoLite(r.liveDate))}</span> },
    { key: "st", header: "Status", width: "176px", sort: (r) => r.state, render: (r) => <Chip tone={TONE[r.state]} icon={ICON[r.state]}>{r.state.toLowerCase()}</Chip> },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Harga Accurate dipakai" value={counts.LIVE ?? 0} unit={`/ ${rows.length}`} icon="cloud" tone="good" sub={lastSync ? `tarikan terakhir ${lastSync}` : "belum pernah menarik"} />
        <Stat label="Manual terkunci" value={counts.MANUAL ?? 0} icon="lock" />
        <Stat label="Karantina (lonjakan)" value={counts.KARANTINA ?? 0} icon="warn" tone={counts.KARANTINA ? "warn" : undefined} sub="selisih Accurate vs manual melewati batas" />
        <Stat label="Tanpa referensi" value={counts["TANPA REFERENSI"] ?? 0} icon="unlock" tone={counts["TANPA REFERENSI"] ? "bad" : undefined} sub="belum terhubung ke barang Accurate" />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border border-rule-2 bg-plate px-4 py-3">
        <Icon name="cloud" size={22} className="text-sea" />
        <div className="min-w-0 flex-1 basis-[240px] text-[13px]">
          <b>Tarik harga terbaru dari Accurate</b>
          <div className="text-[12px] text-ink-3">{accurateReady ? "Membaca faktur pembelian terbaru per barang referensi; harga tanpa PPN, setelah diskon." : "Token API Accurate belum diisi (ACCURATE_API_TOKEN & ACCURATE_SIGNATURE_SECRET). Harga memakai nilai manual/sheet."}</div>
        </div>
        {canSync && <button className="btn btn-ink" onClick={sync} disabled={syncing || !accurateReady}><Icon name="refresh" size={16} className={syncing ? "animate-spin" : ""} />{syncing ? "Menarik…" : "Tarik dari Accurate"}</button>}
      </div>
      {msg && (
        <p className={`mt-2 text-[12.5px] ${msg.ok ? "text-good" : "text-bad"}`} role="status">
          {msg.text}{msg.missing?.length ? <span className="text-ink-3"> · tidak ditemukan: {msg.missing.slice(0, 8).join(", ")}{msg.missing.length > 8 ? ` +${msg.missing.length - 8}` : ""}</span> : null}
        </p>
      )}

      <div className="mt-5">
        <FilterBar>
          <div className="relative">
            <Icon name="search" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kode, nama, referensi Accurate…" className="input w-72 pl-8" aria-label="Cari consumable" />
          </div>
          <Chips value={state} onChange={setState} options={[{ v: "ALL", label: "Semua", n: rows.length }, ...Object.entries(counts).map(([k, n]) => ({ v: k, label: k.toLowerCase(), n }))]} />
        </FilterBar>
        <VirtualTable rows={list} columns={cols} rowKey={(r) => r.code} onRowClick={setSel} height={620} rowHeight={54} minWidth={1100} initialSort={{ key: "c", dir: "asc" }} empty="Tidak ada consumable yang cocok." />
        <p className="mt-2 text-[12px] text-ink-3">{list.length} consumable · harga per satuan beli, belum PPN</p>
      </div>
      {sel && <Editor key={sel.code} r={sel} canEdit={canEdit} onClose={() => setSel(null)} />}
    </>
  );
}

function Editor({ r, canEdit, onClose }: { r: ResourceView; canEdit: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<"" | "AUTO" | "MANUAL">(r.override?.mode === "MANUAL" ? "MANUAL" : r.override?.mode === "AUTO" ? "AUTO" : "");
  const [manual, setManual] = useState(r.manual !== null ? String(r.manual) : "");
  const [ref, setRef] = useState(r.ref);
  const [factor, setFactor] = useState(r.factor !== null ? String(r.factor) : "");
  const [reason, setReason] = useState("");
  const [impact, setImpact] = useState<Impact | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, startPreview] = useTransition();
  const [saving, startSave] = useTransition();

  const patch = useMemo(() => {
    const m = Number(manual.replace(",", "."));
    const f = Number(factor.replace(",", "."));
    return {
      mode,
      manual: manual && Number.isFinite(m) && m > 0 ? m : null,
      factor: factor && Number.isFinite(f) && f > 0 ? f : null,
      ref: ref.trim() || null,
    };
  }, [mode, manual, factor, ref]);
  const dirty = patch.mode !== (r.override?.mode ?? "") || patch.manual !== r.manual || patch.factor !== r.factor || (patch.ref ?? "") !== r.ref;

  useEffect(() => {
    if (!dirty) { setImpact(null); return; }
    let live = true;
    const t = setTimeout(() => startPreview(async () => {
      const x = await previewResource(r.code, patch);
      if (live && x.ok) setImpact(x.impact);
    }), 500);
    return () => { live = false; clearTimeout(t); };
  }, [patch, dirty, r.code]);

  const save = () => startSave(async () => {
    const x = await changeConsumable(r.code, patch, reason);
    setMsg({ ok: x.ok, text: x.message });
    if (x.ok) setTimeout(onClose, 900);
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Ubah ${r.name}`}>
      <button className="absolute inset-0 bg-ink/40" onClick={onClose} aria-label="Tutup" />
      <aside className="rise relative flex h-full w-full max-w-[560px] flex-col border-l border-rule-2 bg-paper shadow-2xl">
        <header className="flex items-start gap-3 border-b border-rule-2 bg-plate px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="mono text-[10.5px] uppercase tracking-[0.16em] text-accent">{r.code} · {r.section}</div>
            <h2 className="display mt-1 text-[30px] uppercase leading-none">{r.name}</h2>
            <div className="mt-2"><Chip tone={TONE[r.state]} icon={ICON[r.state]}>{r.state.toLowerCase()}</Chip></div>
          </div>
          <button className="btn btn-sm btn-icon" onClick={onClose} aria-label="Tutup"><Icon name="close" size={16} /></button>
        </header>
        <div className="scroll-thin flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-3 gap-px border border-rule-2 bg-rule-2">
            {[["Dipakai", r.used], ["Accurate", r.live], ["Manual", r.manual]].map(([k, v]) => (
              <div key={k as string} className="bg-plate p-3"><div className="mono text-[9.5px] uppercase tracking-[0.14em] text-ink-3">{k}</div><div className="display num mt-1 text-[26px]">{fmt.n(v as number | null)}</div><div className="text-[10.5px] text-ink-3">per {r.unitBuy || "sat."}</div></div>
            ))}
          </div>
          {r.accurate && (
            <p className="text-[12.5px] text-ink-2"><Icon name="cloud" size={14} className="mr-1 inline text-sea" />Faktur terakhir: <b>{r.accurate.vendor || "vendor tak tercatat"}</b>, {fmt.date(serialToIsoLite(r.accurate.date))}{r.accurate.name ? <> · “{r.accurate.name}”</> : null}</p>
          )}
          {r.status && <p className="text-[12px] text-ink-3">{r.status}</p>}

          {canEdit ? (
            <Plate no="Ubah" title="Sumber harga">
              <fieldset className="mb-3">
                <legend className="mono mb-1 text-[10px] uppercase tracking-[0.14em] text-ink-3">Mode</legend>
                <div className="flex border border-rule-2 text-[12.5px]">
                  {([["", "Bawaan sheet"], ["AUTO", "Ikuti Accurate"], ["MANUAL", "Kunci manual"]] as const).map(([v, l]) => (
                    <button key={v} type="button" onClick={() => setMode(v)} className={`flex-1 px-2 py-1.5 ${mode === v ? "bg-ink text-paper" : "text-ink-2 hover:bg-plate-2"}`}>{l}</button>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">Harga manual / {r.unitBuy || "sat."}</span><input value={manual} onChange={(e) => setManual(e.target.value)} inputMode="decimal" className="input input-sig mono w-full text-right" /></label>
                <label className="block"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">Faktor satuan</span><input value={factor} onChange={(e) => setFactor(e.target.value)} inputMode="decimal" placeholder="1" className="input input-sig mono w-full text-right" /></label>
                <label className="block sm:col-span-2"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">Referensi barang Accurate (kode / nama)</span><input value={ref} onChange={(e) => setRef(e.target.value)} className="input w-full" placeholder={r.sheetRef || "kode barang"} /></label>
              </div>
              <label className="mt-3 block"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">Alasan</span><textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="input h-auto w-full py-2" placeholder="mis. Vendor baru, harga kontrak 3 bulan" /></label>
              <button className="btn btn-accent mt-3 w-full" disabled={!dirty || reason.trim().length < 5 || saving} onClick={save}><Icon name="save" size={16} />{saving ? "Menyimpan…" : "Simpan ke draf"}</button>
              {msg && <p className={`mt-2 text-[12.5px] ${msg.ok ? "text-good" : "text-bad"}`} role="status">{msg.text}</p>}
            </Plate>
          ) : <p className="text-[13px] text-ink-2">Level Anda hanya dapat melihat consumable.</p>}
          <ImpactPanel impact={impact} busy={busy} empty="Ubah sumber harga untuk melihat dampaknya ke HPP." />
        </div>
      </aside>
    </div>
  );
}

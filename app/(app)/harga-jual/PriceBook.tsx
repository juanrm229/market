"use client";
import { useMemo, useState, useTransition } from "react";
import { Icon } from "@/components/icons/Icon";
import { Chip, Delta, Empty, Plate, Stat } from "@/components/ui/kit";
import { Chips, FilterBar, VirtualTable, type Column } from "@/components/ui/VirtualTable";
import { publishPrices } from "@/app/actions";
import { fmt } from "@/lib/format";
import type { Period } from "@/lib/hpp/store";

export interface PriceRow {
  kode: string; kategori: string; pekerjaan: string; spesifikasi: string; satuan: string; minimum: number; acuan: number;
  draftMin: number | null; draftAcuan: number | null; hpp: number | null;
}
export interface MatRow { kode: string; nama: string; kategori: string; satuan: string; jual: number; tgl: string | null; beli: number | null }

export function PriceBook({
  rows, materials, periods, active, markup, matMode, changed, canDraft, canPublish, canCost, suggestId, today,
}: {
  rows: PriceRow[]; materials: MatRow[]; periods: Period[]; active: Period | null; markup: number; matMode: string; changed: number;
  canDraft: boolean; canPublish: boolean; canCost: boolean; suggestId: string; today: string;
}) {
  const [tab, setTab] = useState<"jasa" | "material" | "periode">("jasa");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("ALL");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [dlg, setDlg] = useState(false);

  const cats = useMemo(() => [...new Set(rows.map((r) => r.kategori))], [rows]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => (cat === "ALL" || r.kategori === cat) && (!onlyChanged || (r.draftAcuan !== null && Math.abs(r.draftAcuan - r.acuan) > 0.5)) && (!t || `${r.kode} ${r.pekerjaan} ${r.spesifikasi}`.toLowerCase().includes(t)));
  }, [rows, q, cat, onlyChanged]);
  const matList = useMemo(() => {
    const t = q.trim().toLowerCase();
    return materials.filter((m) => !t || `${m.kode} ${m.nama} ${m.kategori}`.toLowerCase().includes(t));
  }, [materials, q]);

  const cols: Column<PriceRow>[] = [
    { key: "k", header: "Kode", width: "92px", sort: (r) => r.kode, render: (r) => <span className="mono text-[12px] text-ink-2">{r.kode}</span> },
    { key: "p", header: "Pekerjaan", width: "minmax(240px,2.4fr)", sort: (r) => r.pekerjaan, render: (r) => <div className="min-w-0"><div className="truncate font-medium">{r.pekerjaan}</div><div className="truncate text-[11.5px] text-ink-3">{r.kategori}{r.spesifikasi ? ` · ${r.spesifikasi}` : ""}</div></div> },
    { key: "s", header: "Sat.", width: "56px", render: (r) => <span className="text-ink-3">{r.satuan}</span> },
    { key: "m", header: "Minimum", width: "112px", align: "right", sort: (r) => r.minimum, render: (r) => <span className="mono">{fmt.n(r.minimum)}</span> },
    { key: "a", header: "Harga acuan", width: "130px", align: "right", sort: (r) => r.acuan, render: (r) => <b className="mono text-[14px]">{fmt.n(r.acuan)}</b> },
    ...(canCost ? [{ key: "h", header: "HPP", width: "104px", align: "right" as const, sort: (r: PriceRow) => r.hpp, render: (r: PriceRow) => <span className="mono text-ink-3">{fmt.n(r.hpp)}</span> }] : []),
    ...(canDraft
      ? [{
          key: "d", header: "Draf berikutnya", width: "170px", align: "right" as const, sort: (r: PriceRow) => (r.draftAcuan !== null ? r.draftAcuan / r.acuan - 1 : null),
          render: (r: PriceRow) => r.draftAcuan === null ? <span className="text-ink-3">–</span> : (
            <span className="inline-flex items-center justify-end gap-2"><span className="mono text-[12px]">{fmt.n(r.draftAcuan)}</span><Delta v={r.draftAcuan / r.acuan - 1} goodWhen="neutral" /></span>
          ),
        }]
      : []),
  ];
  const mcols: Column<MatRow>[] = [
    { key: "k", header: "Kode", width: "110px", sort: (r) => r.kode, render: (r) => <span className="mono text-[12px] text-ink-2">{r.kode}</span> },
    { key: "n", header: "Material", width: "minmax(240px,2.4fr)", sort: (r) => r.nama, render: (r) => <div className="min-w-0"><div className="truncate font-medium">{r.nama}</div><div className="truncate text-[11.5px] text-ink-3">{r.kategori}</div></div> },
    { key: "s", header: "Sat.", width: "64px", render: (r) => <span className="text-ink-3">{r.satuan}</span> },
    { key: "j", header: "Harga jual", width: "130px", align: "right", sort: (r) => r.jual, render: (r) => <b className="mono text-[14px]">{fmt.n(r.jual)}</b> },
    ...(canCost ? [{ key: "b", header: "Harga beli", width: "120px", align: "right" as const, sort: (r: MatRow) => r.beli, render: (r: MatRow) => <span className="mono text-ink-3">{fmt.n(r.beli)}</span> }] : []),
    { key: "t", header: "Faktur", width: "100px", render: (r) => <span className="mono text-[11.5px] text-ink-3">{fmt.dateShort(r.tgl)}</span> },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Periode berlaku" value={active ? active.id.split(" ")[0].replace("DH-", "") : "–"} icon="stamp" sub={active ? `${active.id.split(" ")[1] ?? ""} · mulai ${fmt.date(active.mulai)}` : "Belum ada periode terbit"} />
        <Stat label="Jenis pekerjaan" value={rows.length} icon="tag" sub="harga jasa terbit" />
        <Stat label="Markup material" value={fmt.pct(markup, false)} icon="percent" sub="di atas harga beli Accurate" />
        {canDraft ? <Stat label="Draf berbeda dari terbit" value={changed} icon="diff" tone={changed ? "warn" : undefined} sub={changed ? "menunggu penerbitan Lead" : "harga draf = harga terbit"} /> : <Stat label="Semua harga" value="Rp" unit="belum PPN" icon="info" sub="Harga di bawah minimum perlu persetujuan Lead" />}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="flex border border-rule-2">
          {([["jasa", `Jasa (${rows.length})`], ["material", `Material (${materials.length})`], ["periode", `Periode (${periods.length})`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`px-3.5 py-1.5 text-[12.5px] ${tab === k ? "bg-ink text-paper" : "text-ink-2 hover:bg-plate-2"}`}>{l}</button>
          ))}
        </div>
        {tab !== "periode" && (
          <div className="relative">
            <Icon name="search" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari…" className="input w-64 pl-8" aria-label="Cari harga" />
          </div>
        )}
        <div className="ml-auto flex gap-2">
          <button className="btn btn-sm no-print" onClick={() => window.print()}><Icon name="print" size={14} />Cetak</button>
          {canPublish && <button className="btn btn-accent btn-sm" onClick={() => setDlg(true)}><Icon name="stamp" size={14} />Terbitkan periode baru</button>}
        </div>
      </div>

      <div className="mt-3">
        {tab === "jasa" && (
          rows.length === 0 ? <Plate><Empty icon="tag" title="Belum ada harga terbit">Lead Marketing perlu menerbitkan periode pertama dari draf harga.</Empty></Plate> : (
            <>
              <FilterBar>
                <Chips value={cat} onChange={setCat} options={[{ v: "ALL", label: "Semua" }, ...cats.map((c) => ({ v: c, label: c }))]} />
                {canDraft && <button className={`chip ${onlyChanged ? "" : ""}`} data-tone={onlyChanged ? "warn" : undefined} onClick={() => setOnlyChanged((v) => !v)}>{onlyChanged ? "Hanya yang berubah ✓" : "Hanya yang berubah"}</button>}
              </FilterBar>
              <VirtualTable rows={list} columns={cols} rowKey={(r) => r.kode} height={620} rowHeight={54} minWidth={canDraft ? 960 : 760} initialSort={{ key: "k", dir: "asc" }} empty="Tidak ada harga yang cocok." />
            </>
          )
        )}
        {tab === "material" && (
          <>
            <p className="mb-2 text-[12.5px] text-ink-2">Harga jual material = harga beli terbaru dari Accurate × (1 + {fmt.pct(markup, false)}), dibulatkan ke atas per Rp100. {matMode !== "live" && <Chip tone="warn">data demo</Chip>}</p>
            <VirtualTable rows={matList} columns={mcols} rowKey={(r) => r.kode} height={620} rowHeight={52} minWidth={720} initialSort={{ key: "n", dir: "asc" }} empty="Tidak ada material." />
          </>
        )}
        {tab === "periode" && (
          <Plate no="Arsip" title="Riwayat periode harga" bodyClassName="p-0">
            {periods.length === 0 ? <Empty icon="history" title="Belum ada periode" /> : (
              <table className="tbl">
                <thead><tr><th>Periode</th><th>Berlaku</th><th>Status</th><th>Pekerjaan</th><th>Markup</th><th>Disetujui</th><th>Catatan</th></tr></thead>
                <tbody>
                  {[...periods].reverse().map((p) => (
                    <tr key={p.id}>
                      <td className="mono font-medium">{p.id}</td>
                      <td className="whitespace-nowrap text-[12.5px]">{fmt.date(p.mulai)}{p.selesai ? ` – ${fmt.date(p.selesai)}` : ""}</td>
                      <td><Chip tone={p.status === "BERLAKU" ? "good" : undefined}>{p.status.toLowerCase()}</Chip></td>
                      <td className="mono num">{p.jumlah}</td>
                      <td className="mono num">{fmt.pct(p.markup, false)}</td>
                      <td className="text-[12.5px]">{p.disetujui}<div className="text-[10.5px] text-ink-3">{p.oleh} · {p.diterbitkan}</div></td>
                      <td className="max-w-[220px] text-[12px] text-ink-2">{p.catatan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Plate>
        )}
      </div>
      {dlg && <PublishDialog suggestId={suggestId} today={today} changed={changed} onClose={() => setDlg(false)} />}
    </>
  );
}

function PublishDialog({ suggestId, today, changed, onClose }: { suggestId: string; today: string; changed: number; onClose: () => void }) {
  const [f, setF] = useState({ id: suggestId, mulai: today, disetujui: "", catatan: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const go = () => start(async () => {
    const r = await publishPrices(f);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) setTimeout(() => { onClose(); location.reload(); }, 1100);
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Terbitkan periode harga">
      <button className="absolute inset-0 bg-ink/50" onClick={onClose} aria-label="Tutup" />
      <div className="plate rise relative w-full max-w-lg bg-plate p-6">
        <div className="mono text-[10.5px] uppercase tracking-[0.16em] text-accent">Penerbitan</div>
        <h2 className="display mt-1 text-[34px] uppercase leading-none">Terbitkan periode harga</h2>
        <p className="mt-2 text-[13px] text-ink-2">Seluruh harga draf saat ini ({changed} berbeda dari periode berlaku) menjadi acuan resmi. Periode sebelumnya otomatis berakhir.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">ID periode</span><input className="input w-full" value={f.id} onChange={set("id")} /></label>
          <label className="block"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">Berlaku mulai</span><input type="date" className="input w-full" value={f.mulai} onChange={set("mulai")} /></label>
          <label className="block sm:col-span-2"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">Disetujui oleh</span><input className="input input-sig w-full" value={f.disetujui} onChange={set("disetujui")} placeholder="Nama pejabat penyetuju" /></label>
          <label className="block sm:col-span-2"><span className="mono mb-1 block text-[10px] uppercase tracking-[0.14em] text-ink-3">Catatan</span><textarea rows={2} className="input h-auto w-full py-2" value={f.catatan} onChange={set("catatan")} /></label>
        </div>
        {msg && <p className={`mt-3 text-[12.5px] ${msg.ok ? "text-good" : "text-bad"}`} role="status">{msg.text}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn" onClick={onClose}>Batal</button>
          <button className="btn btn-accent" disabled={pending || !f.disetujui.trim()} onClick={go}><Icon name="stamp" size={16} />{pending ? "Menerbitkan…" : "Terbitkan"}</button>
        </div>
      </div>
    </div>
  );
}

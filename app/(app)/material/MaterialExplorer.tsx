"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Download, Search, X } from "lucide-react";
import type { Material, Purchase, StockRow } from "@/lib/types";
import { fmt } from "@/lib/format";
import { Delta, StatusPill, Tile } from "@/components/ui/primitives";
import { VirtualTable, type Column } from "@/components/ui/VirtualTable";
import { PriceHistory } from "@/components/charts/Charts";

type StatusF = "all" | "segar" | "cek" | "lama" | "naik" | "turun";

const ageOf = (m: Material) => m.umurHari ?? (m.tgl ? (Date.now() - Date.parse(m.tgl)) / 864e5 : 9999);

export function MaterialExplorer({ materials, categories, beli }: { materials: Material[]; categories: string[]; beli: boolean }) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [cat, setCat] = useState("all");
  const [st, setSt] = useState<StatusF>("all");
  const [sel, setSel] = useState<Material | null>(null);

  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return materials.filter((m) => {
      if (cat !== "all" && m.kategori !== cat) return false;
      const a = ageOf(m);
      if (st === "segar" && a > 90) return false;
      if (st === "cek" && (a <= 90 || a > 365)) return false;
      if (st === "lama" && a <= 365) return false;
      if (st === "naik" && !((m.perubahan ?? 0) > 0)) return false;
      if (st === "turun" && !((m.perubahan ?? 0) < 0)) return false;
      if (ql && !`${m.kode} ${m.nama} ${m.kategori} ${beli ? m.vendor : ""}`.toLowerCase().includes(ql)) return false;
      return true;
    });
  }, [materials, q, cat, st, beli]);

  const columns: Column<Material>[] = [
    { key: "kode", header: "Kode", width: "90px", render: (m) => <span className="font-mono text-[11.5px] text-ink-3">{m.kode || "—"}</span>, sort: (m) => m.kode },
    { key: "nama", header: "Nama material", width: "minmax(240px,2.4fr)", render: (m) => <div className="min-w-0"><div className="truncate font-medium">{m.nama}</div><div className="truncate text-[11.5px] text-ink-3">{m.kategori}</div></div>, sort: (m) => m.nama },
    { key: "sat", header: "Sat", width: "60px", render: (m) => <span className="text-ink-2">{m.satuan}</span> },
    { key: "harga", header: beli ? "Harga beli" : "Harga jual", width: "120px", align: "right", render: (m) => <span className="font-medium">{fmt.n(m.harga)}</span>, sort: (m) => m.harga },
    { key: "ppn", header: "Incl. PPN 11%", width: "120px", align: "right", render: (m) => <span className="text-ink-2">{fmt.n(Math.round(m.harga * 1.11))}</span>, sort: (m) => m.harga },
    { key: "delta", header: "Δ harga", width: "90px", align: "right", render: (m) => <Delta v={m.perubahan} />, sort: (m) => m.perubahan },
    { key: "pos", header: "Posisi 12 bln", width: "130px", render: (m) => <Position m={m} /> },
    { key: "tgl", header: "Tgl harga", width: "100px", render: (m) => <span className="num text-ink-2">{fmt.dateShort(m.tgl)}</span>, sort: (m) => m.tgl },
    { key: "status", header: "Status", width: "120px", render: (m) => { const a = ageOf(m); return <StatusPill tone={a <= 90 ? "good" : a <= 365 ? "warn" : "bad"}>{a <= 90 ? "Segar" : a <= 365 ? "Perlu cek" : "> 1 tahun"}</StatusPill>; }, sort: (m) => ageOf(m) },
    ...(beli
      ? [
          { key: "vendor", header: "Vendor", width: "minmax(160px,1.2fr)", render: (m: Material) => <span className="truncate text-ink-2">{m.vendor || "—"}</span>, sort: (m: Material) => m.vendor },
          { key: "stok", header: "Stok", width: "70px", align: "right" as const, render: (m: Material) => <span className="text-ink-2">{m.stok ?? "—"}</span>, sort: (m: Material) => m.stok },
        ]
      : []),
  ];

  const exportCsv = () => {
    const head = ["Kode", "Nama", "Kategori", "Satuan", beli ? "Harga beli" : "Harga jual", "Incl PPN", "Harga sebelumnya", "Perubahan", "Tgl harga", ...(beli ? ["Vendor"] : [])];
    const body = rows.map((m) => [m.kode, m.nama, m.kategori, m.satuan, m.harga, Math.round(m.harga * 1.11), m.hargaSebelum ?? "", m.perubahan !== null ? (m.perubahan * 100).toFixed(1) + "%" : "", m.tgl ?? "", ...(beli ? [m.vendor] : [])]);
    const blob = new Blob(["﻿" + [head, ...body].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `material-${beli ? "beli" : "jual"}.csv`;
    a.click();
  };

  return (
    <Tile no="Database" title={`${fmt.n(rows.length)} dari ${fmt.n(materials.length)} material`} action={<button className="btn !py-1.5 !text-[12.5px]" onClick={exportCsv}><Download className="h-4 w-4" />CSV</button>}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input className="input !rounded-full pl-10" placeholder={beli ? "Cari kode / nama / kategori / vendor…" : "Cari kode / nama / kategori…"} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-auto !rounded-full" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori">
          <option value="all">Semua kategori</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {([["all", "Semua"], ["segar", "Segar ≤ 90 hr"], ["cek", "Perlu cek"], ["lama", "> 1 tahun"], ["naik", "Naik"], ["turun", "Turun"]] as [StatusF, string][]).map(([v, l]) => (
          <button key={v} onClick={() => setSt(v)} className={`rounded-full px-3.5 py-1.5 text-[12.5px] transition ${st === v ? "bg-pill text-pill-ink" : "bg-surface-2 text-ink-2 hover:text-ink"}`}>{l}</button>
        ))}
      </div>
      <VirtualTable rows={rows} columns={columns} rowKey={(m) => m.key} onRowClick={setSel} initialSort={{ key: "tgl", dir: "desc" }} minWidth={beli ? 1220 : 1000} height={620} />
      <AnimatePresence>{sel && <Drawer m={sel} beli={beli} onClose={() => setSel(null)} />}</AnimatePresence>
    </Tile>
  );
}

function Position({ m }: { m: Material }) {
  if (m.min12 === null || m.max12 === null || m.max12 === m.min12) return <span className="text-[11px] text-ink-3">—</span>;
  const p = Math.max(0, Math.min(1, (m.harga - m.min12) / (m.max12 - m.min12)));
  return (
    <div className="relative h-1.5 w-full rounded-full bg-surface-3" title={`Termurah ${fmt.n(m.min12)} · termahal ${fmt.n(m.max12)}`}>
      <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] bg-ink" style={{ left: `${p * 100}%` }} />
    </div>
  );
}

function Drawer({ m, beli, onClose }: { m: Material; beli: boolean; onClose: () => void }) {
  const [data, setData] = useState<{ history: Purchase[]; stock: StockRow[] } | null>(null);
  useEffect(() => {
    if (!beli) return;
    fetch(`/api/material?kode=${encodeURIComponent(m.kode)}&nama=${encodeURIComponent(m.nama)}`).then((r) => r.json()).then(setData).catch(() => setData({ history: [], stock: [] }));
  }, [m, beli]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
      <motion.aside
        initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 38 }}
        className="tile scroll-thin absolute bottom-3 right-3 top-3 w-[min(560px,calc(100vw-24px))] overflow-y-auto !rounded-[28px] p-6"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[11px] text-ink-3">{m.kode || "tanpa kode Accurate"} · {m.kategori}</div>
            <h3 className="mt-1 text-[20px] font-semibold leading-tight">{m.nama}</h3>
          </div>
          <button className="arrow-btn hover:!rotate-0" onClick={onClose} aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="tile tile-accent !shadow-none p-4">
            <div className="text-[12px] opacity-70">{beli ? "Harga beli terbaru" : "Harga jual"} / {m.satuan}</div>
            <div className="num mt-1 text-[26px] font-semibold tracking-tight">{fmt.rp(m.harga)}</div>
            <div className="num text-[12px] opacity-70">incl. PPN {fmt.rp(m.harga * 1.11)}</div>
          </div>
          <div className="rounded-2xl bg-surface-2 p-4">
            <div className="text-[12px] text-ink-3">Sebelumnya</div>
            <div className="num mt-1 text-[20px] font-semibold">{fmt.rp(m.hargaSebelum)}</div>
            <div className="text-[12px]"><Delta v={m.perubahan} /> <span className="text-ink-3">{fmt.dateShort(m.tglSebelum)}</span></div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-3 text-[12px]">
          {[["Termurah 12 bln", m.min12], ["Rata-rata 12 bln", m.avg12], ["Termahal 12 bln", m.max12]].map(([k, v]) => (
            <div key={k as string} className="rounded-2xl bg-surface-2 p-3"><div className="text-ink-3">{k}</div><div className="num mt-0.5 font-semibold">{fmt.n(v as number | null)}</div></div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
          <span className="chip">Tgl harga {fmt.date(m.tgl)}</span>
          <span className="chip">Umur {Math.round(ageOf(m))} hari</span>
          <span className="chip">Sumber {m.sumber || "—"}</span>
          <span className="chip">{m.jumlahBeli}× tercatat</span>
          {beli && m.vendor && <span className="chip">Vendor {m.vendor}</span>}
          {beli && m.vendorTermurah && <span className="chip">Termurah: {m.vendorTermurah}</span>}
        </div>
        {beli && (
          <>
            <div className="block-no mb-2 mt-6">Riwayat harga beli (faktur Accurate)</div>
            {!data ? <div className="skeleton h-[200px]" /> : data.history.length > 1 ? <PriceHistory data={data.history.map((h) => ({ tgl: h.tgl, harga: h.harga, vendor: h.vendor }))} /> : <p className="text-[12.5px] text-ink-3">Riwayat faktur belum cukup untuk grafik.</p>}
            {data && data.history.length > 0 && (
              <table className="dt mt-3 w-full">
                <thead><tr><th>Tanggal</th><th>Vendor</th><th className="text-right">Qty</th><th className="text-right">Harga</th></tr></thead>
                <tbody className="num">
                  {[...data.history].reverse().slice(0, 12).map((h, i) => (
                    <tr key={i}><td>{fmt.dateShort(h.tgl)}</td><td className="max-w-[180px] truncate font-sans">{h.vendor}</td><td className="text-right">{fmt.n(h.qty)} {h.satuan}</td><td className="text-right">{fmt.n(h.harga)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            {data && data.stock.length > 0 && (
              <>
                <div className="block-no mb-2 mt-6">Stok per gudang</div>
                <div className="grid grid-cols-2 gap-2">
                  {data.stock.map((s) => (
                    <div key={s.gudang} className="rounded-2xl bg-surface-2 p-3 text-[12.5px]"><div className="text-ink-3">{s.gudang}</div><div className="num font-semibold">{fmt.n(s.stok)} {s.satuan} · {fmt.rpc(s.nilai)}</div></div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </motion.aside>
    </motion.div>
  );
}

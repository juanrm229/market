"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, ExternalLink, Search } from "lucide-react";
import type { MarketPrice } from "@/lib/types";
import { fmt } from "@/lib/format";
import { Delta, Meter, StatusPill, Tile } from "@/components/ui/primitives";
import { VirtualTable, type Column } from "@/components/ui/VirtualTable";

export interface JobRow {
  kode: string; pekerjaan: string; spesifikasi: string; kategori: string; satuan: string; minimum: number; acuan: number;
  hpp?: number | null; buka?: number | null; markup?: number | null; rb?: number | null; nRb?: number | null; batasPasar?: number | null; deltaHpp?: number | null; status?: string; keyakinan?: string;
}

export function JobExplorer({ rows, categories, hpp, market = [] }: { rows: JobRow[]; categories: string[]; hpp: boolean; market?: MarketPrice[] }) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [cat, setCat] = useState("all");
  const [sel, setSel] = useState<JobRow | null>(null);
  const filtered = useMemo(() => {
    const ql = q.toLowerCase();
    return rows.filter((r) => (cat === "all" || r.kategori === cat) && `${r.kode} ${r.pekerjaan} ${r.spesifikasi}`.toLowerCase().includes(ql));
  }, [rows, q, cat]);

  const base: Column<JobRow>[] = [
    { key: "kode", header: "Kode", width: "96px", render: (r) => <span className="font-mono text-[12px] font-medium">{r.kode}</span>, sort: (r) => r.kode },
    { key: "p", header: "Pekerjaan", width: "minmax(260px,2.5fr)", render: (r) => <div className="min-w-0"><div className="truncate font-medium">{r.pekerjaan}</div><div className="truncate text-[11.5px] text-ink-3">{r.spesifikasi || r.kategori}</div></div>, sort: (r) => r.pekerjaan },
    { key: "sat", header: "Sat", width: "64px", render: (r) => <span className="text-ink-2">{r.satuan}</span> },
  ];
  const cols: Column<JobRow>[] = hpp
    ? [
        ...base,
        { key: "hpp", header: "HPP / sat", width: "110px", align: "right", render: (r) => <span className="text-ink-2">{fmt.n(r.hpp)}</span>, sort: (r) => r.hpp ?? null },
        { key: "min", header: "Minimum", width: "110px", align: "right", render: (r) => fmt.n(r.minimum), sort: (r) => r.minimum },
        { key: "acuan", header: "Acuan", width: "110px", align: "right", render: (r) => <b>{fmt.n(r.acuan)}</b>, sort: (r) => r.acuan },
        { key: "mk", header: "Markup", width: "130px", render: (r) => <div className="flex items-center gap-2"><Meter value={Math.max(0, r.markup ?? 0)} max={1} color={(r.markup ?? 0) < 0.15 ? "var(--bad)" : "var(--s7)"} className="w-14" /><span className="num text-[12px]">{fmt.pct(r.markup, false)}</span></div>, sort: (r) => r.markup ?? null },
        { key: "rb", header: "RB 2026", width: "100px", align: "right", render: (r) => <span className="text-ink-2">{fmt.n(r.rb)}</span>, sort: (r) => r.rb ?? null },
        { key: "dh", header: "Δ HPP", width: "80px", align: "right", render: (r) => <Delta v={r.deltaHpp} />, sort: (r) => r.deltaHpp ?? null },
        { key: "st", header: "Status", width: "minmax(150px,1fr)", render: (r) => <StatusPill tone={/PASS|pasar/i.test(r.status ?? "") ? "good" : /TINJAU/i.test(r.status ?? "") ? "warn" : "muted"}>{r.status || "—"}</StatusPill>, sort: (r) => r.status ?? "" },
      ]
    : [
        ...base,
        { key: "kat", header: "Kategori", width: "minmax(160px,1fr)", render: (r) => <span className="truncate text-ink-2">{r.kategori}</span>, sort: (r) => r.kategori },
        { key: "min", header: "Harga minimum", width: "130px", align: "right", render: (r) => fmt.n(r.minimum), sort: (r) => r.minimum },
        { key: "acuan", header: "Harga acuan", width: "130px", align: "right", render: (r) => <b>{fmt.n(r.acuan)}</b>, sort: (r) => r.acuan },
        { key: "ppn", header: "Acuan + PPN", width: "130px", align: "right", render: (r) => <span className="text-ink-2">{fmt.n(Math.round(r.acuan * 1.11))}</span>, sort: (r) => r.acuan },
      ];

  const csv = () => {
    const head = hpp ? ["Kode", "Pekerjaan", "Spesifikasi", "Kategori", "Sat", "HPP", "Minimum", "Acuan", "Markup"] : ["Kode", "Pekerjaan", "Spesifikasi", "Kategori", "Sat", "Minimum", "Acuan"];
    const body = filtered.map((r) => (hpp ? [r.kode, r.pekerjaan, r.spesifikasi, r.kategori, r.satuan, r.hpp ?? "", r.minimum, r.acuan, r.markup ?? ""] : [r.kode, r.pekerjaan, r.spesifikasi, r.kategori, r.satuan, r.minimum, r.acuan]));
    const blob = new Blob(["﻿" + [head, ...body].map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = hpp ? "database-hpp.csv" : "database-harga.csv";
    a.click();
  };

  const mkt = sel ? market.filter((m) => m.kodeHpp && m.kodeHpp.toUpperCase() === sel.kode.toUpperCase()) : [];

  return (
    <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_360px]">
      <Tile no="Daftar pekerjaan" title={`${fmt.n(filtered.length)} pekerjaan`} action={<button className="btn !py-1.5 !text-[12.5px]" onClick={csv}><Download className="h-4 w-4" />CSV</button>}>
        <div className="mb-3 relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input className="input !rounded-full pl-10" placeholder="Cari kode / pekerjaan / spesifikasi…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="scroll-thin mb-3 flex gap-1.5 overflow-x-auto pb-1">
          {["all", ...categories].map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] ${cat === c ? "bg-pill text-pill-ink" : "bg-surface-2 text-ink-2 hover:text-ink"}`}>
              {c === "all" ? "Semua kategori" : c} <span className="num opacity-60">{c === "all" ? rows.length : rows.filter((r) => r.kategori === c).length}</span>
            </button>
          ))}
        </div>
        <VirtualTable rows={filtered} columns={cols} rowKey={(r) => r.kode} onRowClick={setSel} initialSort={{ key: "kode", dir: "asc" }} minWidth={hpp ? 1150 : 900} height={640} />
      </Tile>
      <Tile className="2xl:sticky 2xl:top-20 2xl:self-start" no="Detail" title={sel ? `${sel.kode} · ${sel.pekerjaan}` : "Pilih baris untuk detail"}>
        {!sel ? (
          <p className="text-[13px] text-ink-3">Klik pekerjaan di tabel. Harga dapat langsung dipakai di halaman Estimasi (bagian IV. Pekerjaan lain).</p>
        ) : (
          <div className="space-y-3 text-[13px]">
            <div className="text-ink-2">{sel.spesifikasi || "—"} · {sel.kategori} · per {sel.satuan}</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-surface-2 p-3"><div className="text-[11.5px] text-ink-3">Minimum</div><div className="num text-[17px] font-semibold">{fmt.rp(sel.minimum)}</div></div>
              <div className="tile-accent rounded-2xl p-3"><div className="text-[11.5px] opacity-70">Acuan</div><div className="num text-[17px] font-semibold">{fmt.rp(sel.acuan)}</div></div>
            </div>
            {hpp && (
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-surface-2 p-3"><div className="text-[11.5px] text-ink-3">HPP</div><div className="num font-semibold">{fmt.rp(sel.hpp)}</div></div>
                <div className="rounded-2xl bg-surface-2 p-3"><div className="text-[11.5px] text-ink-3">Harga buka</div><div className="num font-semibold">{fmt.rp(sel.buka)}</div></div>
                <div className="rounded-2xl bg-surface-2 p-3"><div className="text-[11.5px] text-ink-3">RB 2026 (n={sel.nRb ?? 0})</div><div className="num font-semibold">{fmt.rp(sel.rb)}</div></div>
                <div className="rounded-2xl bg-surface-2 p-3"><div className="text-[11.5px] text-ink-3">Batas pasar</div><div className="num font-semibold">{fmt.rp(sel.batasPasar)}</div></div>
              </div>
            )}
            {hpp && (
              <div>
                <div className="block-no mb-2">Pembanding galangan / pasar ({mkt.length})</div>
                {mkt.length ? (
                  <ul className="space-y-2">
                    {mkt.map((m) => (
                      <li key={m.no} className="rounded-2xl border border-line p-3 text-[12.5px]">
                        <div className="flex justify-between gap-2"><b className="truncate">{m.penyedia}</b><span className="num shrink-0">{fmt.rp(m.setara)}</span></div>
                        <div className="text-ink-3">{m.item} · {m.lokasi} · {m.tanggal} · {m.keyakinan}</div>
                        {m.url && <a href={m.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-accent-fg hover:underline">sumber <ExternalLink className="h-3 w-3" /></a>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-[12.5px] text-ink-3">Belum ada harga pembanding untuk kode ini di HARGA GALANGAN KALTIM.</p>}
              </div>
            )}
          </div>
        )}
      </Tile>
    </div>
  );
}

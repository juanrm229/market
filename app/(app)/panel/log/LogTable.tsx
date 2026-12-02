"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { LogEntry } from "@/lib/panel";
import { Tile } from "@/components/ui/primitives";
import { VirtualTable } from "@/components/ui/VirtualTable";

const TONE: Record<string, string> = {
  LOGIN: "var(--s1)", "LOGIN DITOLAK": "var(--bad)", "SIMPAN ESTIMASI": "var(--s3)", "AJUKAN HARGA": "var(--s4)",
  "SETUJUI HARGA": "var(--good)", "TOLAK HARGA": "var(--bad)", "TAMBAH PENGGUNA": "var(--s7)", "UBAH PENGGUNA": "var(--s7)",
  "UBAH AKSES": "var(--s5)", "INPUT PROJECT": "var(--s2)", "SINKRON ULANG": "var(--ink-3)",
};

export function LogTable({ logs }: { logs: LogEntry[] }) {
  const [q, setQ] = useState("");
  const [aksi, setAksi] = useState("all");
  const kinds = useMemo(() => [...new Set(logs.map((l) => l.aksi))].sort(), [logs]);
  const rows = useMemo(() => logs.filter((l) => (aksi === "all" || l.aksi === aksi) && `${l.email} ${l.detail} ${l.aksi}`.toLowerCase().includes(q.toLowerCase())), [logs, q, aksi]);
  return (
    <Tile no="Log aktivitas" title={`${rows.length} catatan terbaru`}>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input className="input !rounded-full pl-10" placeholder="Cari email atau detail…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-auto !rounded-full" value={aksi} onChange={(e) => setAksi(e.target.value)} aria-label="Jenis aksi">
          <option value="all">Semua aksi</option>
          {kinds.map((k) => <option key={k}>{k}</option>)}
        </select>
      </div>
      <VirtualTable
        rows={rows}
        rowKey={(l) => l.waktu + l.email + l.aksi + l.detail}
        minWidth={820}
        columns={[
          { key: "w", header: "Waktu (WIB)", width: "140px", render: (l) => <span className="num font-mono text-[12px] text-ink-2">{l.waktu}</span>, sort: (l) => l.waktu },
          { key: "a", header: "Aksi", width: "150px", render: (l) => <span className="inline-flex items-center gap-1.5 text-[12px] font-medium"><span className="h-2 w-2 rounded-full" style={{ background: TONE[l.aksi] ?? "var(--ink-3)" }} />{l.aksi}</span>, sort: (l) => l.aksi },
          { key: "e", header: "Pengguna", width: "minmax(180px,1fr)", render: (l) => <div className="min-w-0"><div className="truncate">{l.email}</div><div className="text-[11px] text-ink-3">{l.level}</div></div>, sort: (l) => l.email },
          { key: "d", header: "Detail", width: "minmax(260px,2fr)", render: (l) => <span className="line-clamp-2 text-[12.5px] text-ink-2">{l.detail}</span> },
        ]}
      />
    </Tile>
  );
}

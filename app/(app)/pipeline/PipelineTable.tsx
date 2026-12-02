"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { PipelineShip } from "@/lib/types";
import { fmt } from "@/lib/format";
import { LevelBadge, StatusPill, Tile } from "@/components/ui/primitives";
import { VirtualTable } from "@/components/ui/VirtualTable";

type P = "all" | PipelineShip["prioritas"];
const LABEL: Record<PipelineShip["prioritas"], string> = { lewat: "Lewat jatuh tempo", "90": "≤ 90 hari", "180": "≤ 180 hari", aman: "> 180 hari" };
const TONE = { lewat: "bad", "90": "warn", "180": "info", aman: "muted" } as const;

export function PipelineTable({ ships, klien }: { ships: PipelineShip[]; klien: boolean }) {
  const [p, setP] = useState<P>("all");
  const [lv, setLv] = useState("all");
  const [q, setQ] = useState("");
  const rows = useMemo(() => ships.filter((s) => (p === "all" || s.prioritas === p) && (lv === "all" || s.level === lv) && `${s.kapal} ${s.client}`.toLowerCase().includes(q.toLowerCase())), [ships, p, lv, q]);
  return (
    <Tile no="Daftar kapal" title={`${rows.length} kapal · urut dari yang paling mendesak`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(["all", "lewat", "90", "180", "aman"] as P[]).map((x) => (
          <button key={x} onClick={() => setP(x)} className={`rounded-full px-3.5 py-1.5 text-[12.5px] ${p === x ? "bg-pill text-pill-ink" : "bg-surface-2 text-ink-2"}`}>
            {x === "all" ? "Semua" : LABEL[x]} <span className="num opacity-60">{x === "all" ? ships.length : ships.filter((s) => s.prioritas === x).length}</span>
          </button>
        ))}
        <select className="input !w-auto !rounded-full" value={lv} onChange={(e) => setLv(e.target.value)} aria-label="Level"><option value="all">Semua level</option>{["STRATEGIC", "PREFERRED", "REGULAR", "HIGH RISK"].map((l) => <option key={l}>{l}</option>)}</select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input className="input !rounded-full pl-10" placeholder="Cari kapal / client…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <VirtualTable
        rows={rows}
        rowKey={(s) => s.kodeKapal}
        minWidth={1150}
        initialSort={{ key: "sisa", dir: "asc" }}
        columns={[
          { key: "pr", header: "Prioritas", width: "150px", render: (s) => <StatusPill tone={TONE[s.prioritas]}>{LABEL[s.prioritas]}</StatusPill>, sort: (s) => s.sisaHari },
          { key: "sisa", header: "Sisa hari", width: "90px", align: "right", render: (s) => <b className={s.sisaHari < 0 ? "text-bad" : ""}>{s.sisaHari}</b>, sort: (s) => s.sisaHari },
          { key: "pred", header: "Prediksi", width: "110px", render: (s) => <span className="num">{fmt.dateShort(s.prediksi)}</span>, sort: (s) => s.prediksi },
          { key: "k", header: "Kapal", width: "minmax(170px,1.3fr)", render: (s) => <div className="min-w-0"><div className="truncate font-medium">{s.kapal}</div><div className="text-[11.5px] text-ink-3">{s.jenis}</div></div>, sort: (s) => s.kapal },
          { key: "c", header: "Client", width: "minmax(200px,1.5fr)", render: (s) => (klien ? <Link href={`/klien/${s.slug}`} className="truncate hover:underline" onClick={(e) => e.stopPropagation()}>{s.client}</Link> : <span className="truncate">{s.client}</span>), sort: (s) => s.client },
          { key: "lv", header: "Level", width: "120px", render: (s) => <LevelBadge level={s.level} />, sort: (s) => s.level },
          { key: "t", header: "Terakhir", width: "130px", render: (s) => <span className="num text-ink-2">{fmt.dateShort(s.terakhir)} · {s.statusTerakhir}</span>, sort: (s) => s.terakhir },
          { key: "i", header: "Interval", width: "80px", align: "right", render: (s) => <span className="text-ink-2">{fmt.n1(s.intervalBulan)} bln</span>, sort: (s) => s.intervalBulan },
          { key: "n", header: "Nilai terakhir", width: "110px", align: "right", render: (s) => fmt.rpc(s.nilaiTerakhir), sort: (s) => s.nilaiTerakhir },
          { key: "a", header: "", width: "100px", render: (s) => <Link href={`/estimasi?kapal=${encodeURIComponent(s.kapal)}&owner=${encodeURIComponent(s.client)}&jenis=${encodeURIComponent(s.jenis)}`} className="btn !px-3 !py-1 !text-[12px]">Estimasi</Link> },
        ]}
      />
    </Tile>
  );
}

"use client";
import Link from "next/link";
import type { EstimateArchive } from "@/lib/types";
import { fmt } from "@/lib/format";
import { Delta, Tile } from "@/components/ui/primitives";
import { VirtualTable, type Column } from "@/components/ui/VirtualTable";

export function ArchiveTable({ rows, hpp }: { rows: EstimateArchive[]; hpp: boolean }) {
  const cols: Column<EstimateArchive>[] = [
    { key: "w", header: "Tanggal", width: "100px", render: (a) => <span className="num text-ink-2">{fmt.dateShort(a.waktu)}</span>, sort: (a) => a.waktu },
    { key: "k", header: "Kapal", width: "minmax(180px,1.4fr)", render: (a) => <div className="min-w-0"><div className="truncate font-medium">{a.kapal}</div><div className="truncate text-[11.5px] text-ink-3">{a.owner || a.jenis}</div></div>, sort: (a) => a.kapal },
    { key: "d", header: "L × B × D", width: "140px", render: (a) => <span className="num font-mono text-[12px] text-ink-2">{fmt.n1(a.L)} × {fmt.n1(a.B)} × {fmt.n2(a.D)}</span> },
    { key: "b", header: "Bottom", width: "90px", align: "right", render: (a) => fmt.n(a.bottom), sort: (a) => a.bottom },
    { key: "h", header: "Hari dock", width: "90px", align: "right", render: (a) => a.hari, sort: (a) => a.hari },
    { key: "ac", header: "Acuan", width: "120px", align: "right", render: (a) => <b>{fmt.rpc(a.acuan)}</b>, sort: (a) => a.acuan },
    { key: "mn", header: "Minimum", width: "110px", align: "right", render: (a) => <span className="text-ink-2">{fmt.rpc(a.minimum)}</span>, sort: (a) => a.minimum },
    ...(hpp ? [{ key: "hp", header: "Margin", width: "90px", align: "right" as const, render: (a: EstimateArchive) => <span className="text-ink-2">{a.hpp && a.acuan ? fmt.pct(1 - a.hpp / a.acuan, false) : "—"}</span>, sort: (a: EstimateArchive) => (a.hpp && a.acuan ? 1 - a.hpp / a.acuan : null) }] : []),
    { key: "ba", header: "Bottom aktual", width: "130px", align: "right", render: (a) => (a.bottomAktual ? <span className="inline-flex items-center gap-2">{fmt.n(a.bottomAktual)} <Delta v={a.bottom / a.bottomAktual - 1} goodWhen="down" /></span> : <span className="text-ink-3">—</span>) },
    { key: "o", header: "Oleh", width: "minmax(120px,1fr)", render: (a) => <span className="truncate text-ink-2">{a.oleh}</span>, sort: (a) => a.oleh },
    { key: "x", header: "", width: "90px", render: (a) => <Link href={`/estimasi?kapal=${encodeURIComponent(a.kapal)}&owner=${encodeURIComponent(a.owner)}&jenis=${encodeURIComponent(a.jenis)}`} className="btn !px-3 !py-1 !text-[12px]">Buka</Link> },
  ];
  return (
    <Tile no="Arsip" title={`${rows.length} estimasi`}>
      <VirtualTable rows={rows} columns={cols} rowKey={(a) => a.waktu + a.kapal + a.acuan} initialSort={{ key: "w", dir: "desc" }} minWidth={hpp ? 1250 : 1160} />
    </Tile>
  );
}

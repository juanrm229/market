"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { ClientScore } from "@/lib/types";
import { fmt } from "@/lib/format";
import { LevelBadge, Meter, Tile } from "@/components/ui/primitives";
import { VirtualTable } from "@/components/ui/VirtualTable";

export function ClientExplorer({ clients }: { clients: ClientScore[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [tipe, setTipe] = useState("all");
  const [level, setLevel] = useState("all");
  const [seg, setSeg] = useState("all");
  const segs = useMemo(() => [...new Set(clients.map((c) => c.segmen).filter(Boolean))], [clients]);
  const rows = useMemo(
    () => clients.filter((c) => (tipe === "all" || c.tipe === tipe) && (level === "all" || c.level === level) && (seg === "all" || c.segmen === seg) && c.client.toLowerCase().includes(q.toLowerCase())),
    [clients, q, tipe, level, seg],
  );
  return (
    <Tile no="Client explorer" title={`${rows.length} dari ${clients.length} client · ${fmt.rpc(rows.reduce((s, c) => s + c.totalNilai, 0))}`}>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input className="input !rounded-full pl-10" placeholder="Cari client…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-auto !rounded-full" value={tipe} onChange={(e) => setTipe(e.target.value)} aria-label="Tipe"><option value="all">Semua tipe</option><option>NEW</option><option>REPEATED</option></select>
        <select className="input !w-auto !rounded-full" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Level"><option value="all">Semua level</option>{["STRATEGIC", "PREFERRED", "REGULAR", "HIGH RISK"].map((l) => <option key={l}>{l}</option>)}</select>
        <select className="input !w-auto !rounded-full" value={seg} onChange={(e) => setSeg(e.target.value)} aria-label="Segmen"><option value="all">Semua segmen</option>{segs.map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      <VirtualTable
        rows={rows}
        rowKey={(c) => c.slug}
        onRowClick={(c) => router.push(`/klien/${c.slug}`)}
        initialSort={{ key: "skor", dir: "desc" }}
        minWidth={1100}
        columns={[
          { key: "c", header: "Client", width: "minmax(240px,2fr)", render: (c) => <div className="min-w-0"><div className="truncate font-medium">{c.client}</div><div className="text-[11.5px] text-ink-3">{c.tipe} · {c.segmen}</div></div>, sort: (c) => c.client },
          { key: "lv", header: "Level", width: "130px", render: (c) => <LevelBadge level={c.level} />, sort: (c) => c.level },
          { key: "skor", header: "Skor", width: "140px", render: (c) => <div className="flex items-center gap-2"><Meter value={c.final - 1} max={4} color="var(--s3)" className="w-14" /><span className="num font-semibold">{fmt.n2(c.final)}</span></div>, sort: (c) => c.final },
          { key: "p", header: "Project", width: "80px", align: "right", render: (c) => c.jumlahProject, sort: (c) => c.jumlahProject },
          { key: "n", header: "Total nilai", width: "120px", align: "right", render: (c) => fmt.rpc(c.totalNilai), sort: (c) => c.totalNilai },
          { key: "t", header: "Terakhir", width: "110px", render: (c) => <span className="num text-ink-2">{fmt.dateShort(c.last)}</span>, sort: (c) => c.last },
          { key: "tb", header: "Telat bayar", width: "100px", align: "right", render: (c) => <span className={(c.telatBayar ?? 0) > 21 ? "text-bad" : "text-ink-2"}>{c.telatBayar !== null ? `${Math.round(c.telatBayar)} hr` : "—"}</span>, sort: (c) => c.telatBayar },
          { key: "m", header: "Margin", width: "80px", align: "right", render: (c) => <span className="text-ink-2">{c.margin !== null ? `${fmt.n1(c.margin)}%` : "—"}</span>, sort: (c) => c.margin },
          { key: "a", header: "Alert", width: "minmax(180px,1.4fr)", render: (c) => <span className="line-clamp-2 text-[12px] text-ink-2">{c.alert || "—"}</span> },
        ]}
      />
    </Tile>
  );
}

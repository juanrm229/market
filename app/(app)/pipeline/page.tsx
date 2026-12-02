import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getScoringData } from "@/lib/data";
import { scoringSummary } from "@/lib/insights";
import { fmt } from "@/lib/format";
import { DemoBanner, PageHeader, StatusPill } from "@/components/ui/primitives";
import { Guard, PageSkeleton } from "@/components/Guard";
import { PipelineTable } from "./PipelineTable";

export const metadata = { title: "Pipeline Docking" };

async function Content({ klien }: { klien: boolean }) {
  "use cache";
  cacheLife("sheet");
  cacheTag("scoring");
  const sc = await getScoringData();
  const ss = scoringSummary(sc.clients, sc.projects, sc.pipeline);
  const tiles = [
    { tone: "bad" as const, l: "Lewat jatuh tempo (≤ 1 th)", v: `${ss.lewat.length} kapal`, s: "kemungkinan sudah perlu docking" },
    { tone: "warn" as const, l: "Jatuh tempo ≤ 90 hari", v: `${ss.due90.length} kapal`, s: "hubungi untuk booking slot" },
    { tone: "info" as const, l: "Jatuh tempo ≤ 180 hari", v: `${ss.due180.length} kapal`, s: "siapkan penawaran" },
    { tone: "good" as const, l: "Potensi nilai ≤ 180 hari", v: fmt.rpc(ss.potensi180), s: "estimasi dari nilai docking terakhir" },
  ];
  return (
    <>
      <DemoBanner modes={[sc.status]} />
      <PageHeader eyebrow="Client · prediksi kapal jatuh tempo" title="Pipeline Docking" desc="Prediksi = tanggal docking terakhir + interval rata-rata kapal tersebut (atau 24 bulan bila histori < 2 docking). Pakai untuk follow-up sales sebelum kompetitor, lalu langsung buat estimasi." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.l} className="tile p-5">
            <StatusPill tone={t.tone}>{t.l}</StatusPill>
            <div className="num mt-3 text-[30px] font-light leading-none tracking-tight">{t.v}</div>
            <div className="mt-2 text-[12px] text-ink-3">{t.s}</div>
          </div>
        ))}
      </div>
      <div className="mt-4"><PipelineTable ships={sc.pipeline} klien={klien} /></div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="pipeline.lihat">{(v) => <Content klien={v.perms.includes("klien.lihat")} />}</Guard>
    </Suspense>
  );
}

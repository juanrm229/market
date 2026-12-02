import Link from "next/link";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { FilePlus2 } from "lucide-react";
import { getScoringData } from "@/lib/data";
import { projectMonthly, scoringSummary, yearly } from "@/lib/insights";
import { fmt } from "@/lib/format";
import { Delta, DemoBanner, LevelBadge, Meter, PageHeader, Tile } from "@/components/ui/primitives";
import { AreaTrend } from "@/components/charts/Charts";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ClientExplorer } from "./ClientExplorer";

export const metadata = { title: "Client Intelligence" };

async function Content({ canInput }: { canInput: boolean }) {
  "use cache";
  cacheLife("sheet");
  cacheTag("scoring");
  const sc = await getScoringData();
  const ss = scoringSummary(sc.clients, sc.projects, sc.pipeline);
  const years = yearly(sc.projects);
  const ty = years[years.length - 1];
  const trend = projectMonthly(sc.projects, 36);
  const topValue = [...sc.clients].sort((a, b) => b.totalNilai - a.totalNilai).slice(0, 8);
  const insights = [
    ty && `Nilai project ${ty.tahun} mencapai ${fmt.rpc(ty.nilai)}${ty.yoy !== null ? `, ${ty.yoy >= 0 ? "naik" : "turun"} ${fmt.pct(Math.abs(ty.yoy), false)} dibanding tahun lalu` : ""}.`,
    ss.biggest && `${ss.biggest.client} adalah client terbesar: ${fmt.rpc(ss.biggest.totalNilai)} (${fmt.pct(ss.biggest.totalNilai / Math.max(1, ss.total), false)} dari total).`,
    `20% client teratas menyumbang ${fmt.pct(ss.top20Share, false)} nilai project.`,
    `${ss.lewat.length} kapal lewat jatuh tempo docking dan ${ss.due90.length} jatuh tempo ≤ 90 hari, potensi ${fmt.rpc(ss.potensi90)}.`,
    `${ss.lateClients} client rata-rata telat bayar > 21 hari · ${ss.passive} client pasif > 1 tahun.`,
  ].filter(Boolean) as string[];
  return (
    <>
      <DemoBanner modes={[sc.status]} />
      <PageHeader
        eyebrow="Client · Smart Client Scoring"
        title="Client Intelligence"
        desc="Skor 1–5 per client (NEW: Commercial 50% · Credibility 30% · Technical 20%; REPEATED: Revenue 30% · Payment 30% · Operational 15% · Relationship 15% · Value 10%), level, segmen RFM dan rekomendasi tindakan."
        actions={canInput ? <Link href="/klien/baru" className="btn btn-primary"><FilePlus2 className="h-4 w-4" />Input project</Link> : undefined}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <K l="Total nilai project" v={fmt.rpc(ss.total)} s={`${ss.nProjects} project · ${ss.nClients} client`} />
        <K l={`Nilai project ${ty?.tahun ?? ""}`} v={fmt.rpc(ty?.nilai ?? 0)} s={ty?.yoy !== null && ty?.yoy !== undefined ? <><Delta v={ty.yoy} goodWhen="up" /> vs th lalu</> : "—"} />
        <K l="Rata-rata final score" v={`${fmt.n2(ss.avgScore)} / 5`} s={`${ss.levels[0].n} Strategic · ${ss.levels[1].n} Preferred`} />
        <K l="Retention rate" v={fmt.pct(ss.repeat / Math.max(1, ss.nClients), false)} s={`${ss.repeat} client repeat order`} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Tile className="lg:col-span-5" glow no="Insight otomatis" title="Yang perlu diketahui hari ini" source="scoring">
          <ul className="space-y-2.5">
            {insights.map((t, i) => (
              <li key={i} className="flex gap-3 text-[13px] leading-relaxed"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[rgb(var(--glow))]" />{t}</li>
            ))}
          </ul>
        </Tile>
        <Tile className="lg:col-span-7" no="Kinerja" title="Nilai project 36 bulan" source="scoring">
          <AreaTrend data={trend} x="ym" y="nilai" name="Nilai project" color="var(--s3)" height={200} />
        </Tile>
        <Tile className="lg:col-span-4" no="Level" title="Distribusi level client">
          <div className="space-y-3">
            {ss.levels.map((l) => (
              <div key={l.level}>
                <div className="mb-1 flex items-center justify-between text-[12.5px]"><LevelBadge level={l.level} /><span className="num text-ink-2">{l.n} · {fmt.rpc(l.nilai)}</span></div>
                <Meter value={l.n} max={Math.max(1, ss.nClients)} color={`var(--c-${l.level === "HIGH RISK" ? "risk" : l.level.toLowerCase()})`} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11.5px] text-ink-3">Batas: Strategic &gt; 4,0 · Preferred ≥ 3,0 · Regular ≥ 2,0 (tab PARAMETER).</p>
        </Tile>
        <Tile className="lg:col-span-4" no="RFM" title="Segmentasi perilaku">
          <ul className="divide-y divide-line">
            {ss.segments.map((s) => (
              <li key={s.segmen} className="flex items-center justify-between py-2 text-[12.5px]"><span>{s.segmen}</span><span className="num text-ink-2">{s.n} · {fmt.rpc(s.nilai)}</span></li>
            ))}
          </ul>
        </Tile>
        <Tile className="lg:col-span-4" no="Top nilai" title="Client dengan nilai terbesar">
          <ol className="space-y-2">
            {topValue.map((c, i) => (
              <li key={c.slug} className="flex items-center gap-3 text-[12.5px]">
                <span className="num w-4 text-ink-3">{i + 1}</span>
                <Link href={`/klien/${c.slug}`} className="min-w-0 flex-1 truncate hover:underline">{c.client}</Link>
                <span className="num text-ink-2">{fmt.rpc(c.totalNilai)}</span>
              </li>
            ))}
          </ol>
        </Tile>
      </div>
      <div className="mt-4"><ClientExplorer clients={sc.clients} /></div>
    </>
  );
}

function K({ l, v, s }: { l: string; v: string; s: React.ReactNode }) {
  return (
    <div className="tile p-5">
      <div className="text-[12px] font-medium text-ink-2">{l}</div>
      <div className="num mt-2 text-[30px] font-light leading-none tracking-tight">{v}</div>
      <div className="mt-2 text-[12px] text-ink-3">{s}</div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="klien.lihat">{(v) => <Content canInput={v.perms.includes("project.input")} />}</Guard>
    </Suspense>
  );
}

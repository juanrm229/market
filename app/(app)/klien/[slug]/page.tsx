import Link from "next/link";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { AlertTriangle, ArrowLeft, Ship } from "lucide-react";
import { getScoringData } from "@/lib/data";
import { fmt } from "@/lib/format";
import { DemoBanner, LevelBadge, Meter, ScoreRing, StatusPill, Tile } from "@/components/ui/primitives";
import { Guard, PageSkeleton } from "@/components/Guard";
import { levelOf } from "@/lib/engine/scoring";
import { WhatIf } from "./WhatIf";

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="klien.lihat">{(v) => <Resolve params={params} pipeline={v.perms.includes("pipeline.lihat")} />}</Guard>
    </Suspense>
  );
}

async function Resolve({ params, pipeline }: { params: Promise<{ slug: string }>; pipeline: boolean }) {
  const { slug } = await params;
  return <C360 slug={slug} pipeline={pipeline} />;
}

async function C360({ slug, pipeline }: { slug: string; pipeline: boolean }) {
  "use cache";
  cacheLife("sheet");
  cacheTag("scoring");
  const sc = await getScoringData();
  const c = sc.clients.find((x) => x.slug === slug);
  if (!c) {
    return (
      <div className="tile mt-10 p-10 text-center">
        <h1 className="text-[20px] font-semibold">Client tidak ditemukan</h1>
        <Link href="/klien" className="btn mt-4">Kembali</Link>
      </div>
    );
  }
  const projects = sc.projects.filter((p) => p.client === c.client).sort((a, b) => (b.tglAcuan ?? "").localeCompare(a.tglAcuan ?? ""));
  const ships = sc.pipeline.filter((p) => p.client === c.client);
  const contact = projects.find((p) => p.contact)?.contact;
  const alamat = projects.find((p) => p.alamat)?.alamat;
  const repeated = c.tipe === "REPEATED";
  const cats = repeated
    ? [["Revenue", c.revenue, "30%"], ["Payment", c.payment, "30%"], ["Operational", c.operational, "15%"], ["Relationship", c.relationship, "15%"], ["Value", c.value, "10%"]]
    : [["Commercial", c.commercial, "50%"], ["Credibility", c.credibility, "30%"], ["Technical", c.technical, "20%"]];
  const sorted = [...cats].filter((x) => x[1] !== null).sort((a, b) => (b[1] as number) - (a[1] as number));
  const lvColor = levelOf(c.final).color;

  return (
    <>
      <DemoBanner modes={[sc.status]} />
      <Link href="/klien" className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-ink-2 hover:text-ink"><ArrowLeft className="h-4 w-4" />Client Intelligence</Link>
      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Tile glow className="lg:col-span-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <ScoreRing score={c.final} size={140} color={lvColor} />
            <div className="min-w-0 flex-1">
              <div className="block-no">Client 360 · rank #{c.rank ?? "–"}</div>
              <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight">{c.client}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2"><LevelBadge level={c.level} /><span className="chip">{c.tipe}</span><span className="chip">{c.segmen || "—"}</span></div>
              <div className="mt-3 text-[13px] text-ink-2">{contact && <>{contact} · </>}{alamat}</div>
              <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-[13px] leading-relaxed"><b>Rekomendasi:</b> {c.rekomendasi}</p>
            </div>
          </div>
        </Tile>
        <div className="grid grid-cols-2 gap-4 lg:col-span-4">
          {[
            ["Total nilai", fmt.rpc(c.totalNilai)], ["Project", String(c.jumlahProject)], ["Kerjasama", c.lama ? `${c.lama} th` : "—"], ["Fleet", c.fleet !== null ? `${c.fleet} kapal` : "—"],
            ["Rata² margin", c.margin !== null ? `${fmt.n1(c.margin)}%` : "—"], ["Telat bayar", c.telatBayar !== null ? `${Math.round(c.telatBayar)} hr` : "—"],
          ].map(([k, v]) => (
            <div key={k} className="tile p-4"><div className="text-[11.5px] text-ink-3">{k}</div><div className="num mt-1 text-[20px] font-semibold">{v}</div></div>
          ))}
        </div>

        <Tile className="lg:col-span-5" no="Komponen skor" title={repeated ? "Skor REPEATED (dari histori)" : "Skor NEW (dari potensi)"}>
          <div className="space-y-3">
            {cats.map(([k, v, w]) => (
              <div key={k as string}>
                <div className="mb-1 flex justify-between text-[12.5px]"><span>{k} <span className="text-ink-3">· bobot {w}</span></span><span className="num font-semibold">{v !== null ? fmt.n2(v as number) : "—"}</span></div>
                <Meter value={((v as number) ?? 1) - 1} max={4} color="var(--s3)" />
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-[12.5px]">
            <div className="rounded-2xl bg-surface-2 p-3"><div className="text-ink-3">Kekuatan</div><div className="font-semibold">{(sorted[0]?.[0] as string) ?? "—"}</div></div>
            <div className="rounded-2xl bg-surface-2 p-3"><div className="text-ink-3">Perlu diperbaiki</div><div className="font-semibold">{(sorted[sorted.length - 1]?.[0] as string) ?? "—"}</div></div>
          </div>
          {c.alert && (
            <div className="mt-3 flex gap-2 rounded-2xl border border-[color-mix(in_oklab,var(--warn)_40%,transparent)] p-3 text-[12.5px]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--warn)" }} />{c.alert}</div>
          )}
        </Tile>

        <WhatIf client={c} />

        <Tile className="lg:col-span-12" no="Armada & prediksi docking" title={`${ships.length} kapal tercatat`}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {ships.map((s) => (
              <div key={s.kodeKapal} className="rounded-2xl border border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><div className="flex items-center gap-2 truncate font-semibold"><Ship className="h-4 w-4 shrink-0 text-ink-3" />{s.kapal}</div><div className="text-[12px] text-ink-3">{s.jenis} · {s.jumlahDocking}× docking · interval {fmt.n1(s.intervalBulan)} bln</div></div>
                  <StatusPill tone={s.sisaHari < 0 ? "bad" : s.sisaHari <= 90 ? "warn" : s.sisaHari <= 180 ? "info" : "muted"}>{s.sisaHari < 0 ? `lewat ${-s.sisaHari} hr` : `${s.sisaHari} hr lagi`}</StatusPill>
                </div>
                <div className="num mt-3 grid grid-cols-2 gap-2 text-[12px]">
                  <div><div className="text-ink-3">Terakhir</div>{fmt.date(s.terakhir)}</div>
                  <div><div className="text-ink-3">Prediksi</div><b>{fmt.date(s.prediksi)}</b></div>
                </div>
                {pipeline && <Link href={`/estimasi?kapal=${encodeURIComponent(s.kapal)}&owner=${encodeURIComponent(c.client)}&jenis=${encodeURIComponent(s.jenis)}`} className="btn mt-3 w-full !py-1.5 !text-[12.5px]">Buat estimasi untuk kapal ini</Link>}
              </div>
            ))}
          </div>
        </Tile>

        <Tile className="lg:col-span-12" no="Riwayat project" title={`${projects.length} project`}>
          <div className="overflow-x-auto scroll-thin">
            <table className="dt w-full min-w-[820px]">
              <thead><tr><th>Kapal</th><th>Jenis</th><th>Survey</th><th>Naik dock</th><th>Selesai</th><th className="text-right">Nilai</th><th className="text-right">Margin</th><th>Status</th></tr></thead>
              <tbody>
                {projects.map((p, i) => (
                  <tr key={i}>
                    <td className="font-medium">{p.kapal}</td><td className="text-ink-2">{p.jenisKapal}</td><td>{p.statusDocking}</td>
                    <td className="num">{fmt.date(p.naikDock)}</td><td className="num">{fmt.date(p.tglSelesai)}</td>
                    <td className="num text-right">{fmt.rp(p.nilai)}</td><td className="num text-right">{p.margin !== null ? `${fmt.n1(p.margin)}%` : "—"}</td><td>{p.statusProject}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tile>
      </div>
    </>
  );
}

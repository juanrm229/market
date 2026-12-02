import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getJobData, getStaffData, getStaffPeriods } from "@/lib/data";
import { jobStats } from "@/lib/insights";
import { fmt } from "@/lib/format";
import { DemoBanner, PageHeader, StatusPill, Tile } from "@/components/ui/primitives";
import { MarkupScatter } from "@/components/charts/Charts";
import { Guard, PageSkeleton } from "@/components/Guard";
import { JobExplorer, type JobRow } from "./JobExplorer";

export const metadata = { title: "Database Harga" };

async function Content({ hpp }: { hpp: boolean }) {
  "use cache";
  cacheLife("sheet");
  cacheTag(hpp ? "hpp" : "staff");
  const per = await getStaffPeriods();
  const period = per.periods.find((p) => /BERLAKU/i.test(p.status)) ?? per.periods[per.periods.length - 1];

  if (!hpp) {
    const s = await getStaffData();
    const rows: JobRow[] = s.published.map((p) => ({ kode: p.kode, pekerjaan: p.pekerjaan, spesifikasi: p.spesifikasi, kategori: p.kategori, satuan: p.satuan, minimum: p.minimum, acuan: p.acuan }));
    const cats = [...new Set(rows.map((r) => r.kategori))];
    return (
      <>
        <DemoBanner modes={[s.status]} />
        <PageHeader eyebrow="Database · harga terbit" title="Database Harga" desc={<>Seluruh pekerjaan galangan: <b>harga minimum</b> (batas terendah penawaran) dan <b>harga acuan</b> (yang disarankan ditawarkan) dari periode <span className="font-mono">{period?.id}</span>. Di bawah minimum wajib persetujuan Lead Marketing.</>} />
        <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <K l="Total pekerjaan" v={fmt.n(rows.length)} s={`${cats.length} kategori`} />
          <K l="Periode harga" v={period?.id ?? "—"} s={period?.status ?? ""} mono />
          <K l="Berlaku mulai" v={fmt.date(period?.mulai)} s="tetap sampai periode berikutnya terbit" />
          <K l="Aturan" v="Minimum" s="di bawah minimum → ajukan persetujuan" />
        </div>
        <JobExplorer rows={rows} categories={cats} hpp={false} />
      </>
    );
  }

  const j = await getJobData();
  const js = jobStats(j.jobs);
  const rows: JobRow[] = j.jobs.map((x) => ({ ...x, minimum: x.minimum ?? 0, acuan: x.acuan ?? 0 }));
  const scatter = j.jobs.filter((x) => x.hpp && x.markup !== null && x.hpp > 0).map((x) => ({ x: x.hpp!, y: x.markup!, z: 1, label: `${x.kode} · ${x.pekerjaan}` }));
  return (
    <>
      <DemoBanner modes={[j.status]} />
      <PageHeader eyebrow="Database · Kalkulator HPP (internal)" title="Database Harga & HPP" desc="HPP bruto, batas minimum, harga buka, harga jual acuan dan pembanding pasar RB. Markup = (acuan + kredit scrap) ÷ HPP − 1. Hanya terlihat oleh Lead Marketing & Superadmin." />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <K l="Total pekerjaan" v={fmt.n(js.total)} s={`${js.categories.length} kategori`} />
        <K l="Harga pasar · teruji RB" v={fmt.n(js.pasar)} s={`${js.tinjau} perlu tinjau`} />
        <K l="HPP naik vs baseline" v={fmt.n(js.naik)} s={`turun ${js.turun}`} />
        <K l="Median markup acuan" v={fmt.pct(js.medianMarkup, false)} s="(acuan + scrap) ÷ HPP − 1" />
        <K l="Markup < 15%" v={fmt.n(js.thin)} s="di bawah markup minimum" />
      </div>
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Tile className="lg:col-span-7" no="Sebaran markup" title="HPP vs markup per pekerjaan" source="hpp">
          <MarkupScatter data={scatter} />
        </Tile>
        <Tile className="lg:col-span-5" no="Register periode" title="Periode harga terbit" source="hpp">
          <ul className="divide-y divide-line">
            {j.periods.map((p) => (
              <li key={p.id} className="py-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-2"><span className="font-mono font-semibold">{p.id}</span><StatusPill tone={/BERLAKU/i.test(p.status) ? "good" : /TARIK/i.test(p.status) ? "bad" : "muted"}>{p.status}</StatusPill></div>
                <div className="mt-0.5 text-ink-3">{fmt.date(p.mulai)} → {/\d{4}/.test(p.sampai) ? fmt.date(p.sampai) : p.sampai} · {p.jumlah} item {p.disetujui && `· ${p.disetujui}`}</div>
                {p.catatan && <div className="mt-0.5 text-ink-3">{p.catatan}</div>}
              </li>
            ))}
          </ul>
        </Tile>
      </div>
      <JobExplorer rows={rows} categories={js.categories.map((c) => c.kategori)} hpp market={j.market} />
    </>
  );
}

function K({ l, v, s, mono }: { l: string; v: string; s: string; mono?: boolean }) {
  return (
    <div className="tile p-4">
      <div className="text-[11.5px] font-medium text-ink-2">{l}</div>
      <div className={`num mt-1.5 truncate text-[24px] font-light tracking-tight ${mono ? "font-mono !text-[17px] !font-semibold" : ""}`}>{v}</div>
      <div className="mt-1 truncate text-[11.5px] text-ink-3">{s}</div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="harga.jual">{(v) => <Content hpp={v.perms.includes("harga.hpp")} />}</Guard>
    </Suspense>
  );
}

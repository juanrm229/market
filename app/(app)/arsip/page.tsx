import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getStaffData } from "@/lib/data";
import { fmt } from "@/lib/format";
import { median } from "@/lib/insights";
import { DemoBanner, PageHeader, Tile } from "@/components/ui/primitives";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ArchiveTable } from "./ArchiveTable";

export const metadata = { title: "Arsip Estimasi" };

async function Content({ all, email, hpp }: { all: boolean; email: string; hpp: boolean }) {
  "use cache";
  cacheLife("sheet");
  cacheTag("staff");
  const s = await getStaffData();
  const me = email.split("@")[0].toLowerCase();
  const rows = (all ? s.archive : s.archive.filter((a) => a.oleh.toLowerCase().startsWith(me))).map((a) => (hpp ? a : { ...a, hpp: null }));
  const withActual = rows.filter((a) => a.bottomAktual && a.bottom);
  const dev = median(withActual.map((a) => Math.abs(a.bottom / a.bottomAktual! - 1)));
  return (
    <>
      <DemoBanner modes={[s.status]} />
      <PageHeader eyebrow="Kerja · ARSIP ESTIMASI (Staff Workspace)" title="Arsip Estimasi" desc={all ? "Semua estimasi yang disimpan dari website maupun menu Staff Workspace. Isi kolom aktual (opname) di sheet setelah proyek selesai untuk kalibrasi ulang model." : "Estimasi yang Anda simpan. Level Anda hanya melihat arsip milik sendiri."} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ["Estimasi tersimpan", fmt.n(rows.length), `${new Set(rows.map((r) => r.oleh)).size} penyusun`],
          ["Total nilai acuan", fmt.rpc(rows.reduce((t, r) => t + r.acuan, 0)), "belum PPN"],
          ["Sudah ada aktual", fmt.n(withActual.length), "untuk kalibrasi model"],
          ["Deviasi bottom (median)", dev !== null ? fmt.pct(dev, false) : "—", "estimasi vs opname"],
        ].map(([l, v, sub]) => (
          <div key={l} className="tile p-5"><div className="text-[12px] font-medium text-ink-2">{l}</div><div className="num mt-2 text-[28px] font-light leading-none tracking-tight">{v}</div><div className="mt-2 text-[12px] text-ink-3">{sub}</div></div>
        ))}
      </div>
      <div className="mt-4">
        {rows.length ? <ArchiveTable rows={rows} hpp={hpp} /> : <Tile><p className="py-10 text-center text-[13.5px] text-ink-3">Belum ada estimasi tersimpan.</p></Tile>}
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="arsip.milik">{(v) => <Content all={v.perms.includes("arsip.semua")} email={v.email} hpp={v.perms.includes("estimasi.hpp")} />}</Guard>
    </Suspense>
  );
}

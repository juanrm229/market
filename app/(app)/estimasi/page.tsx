import { Suspense } from "react";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ModeBanner, PageTitle } from "@/components/ui/kit";
import { demoWorkload } from "@/lib/demo/data";
import { getCtx, getPublishedState } from "@/lib/hpp/service";
import { readW3 } from "@/lib/hpp/w3";
import { getArchive } from "@/lib/hpp/store";
import type { PublishedPrice } from "@/lib/types";
import { Estimator } from "./Estimator";
import { History } from "./History";

export const metadata = { title: "Estimasi" };

async function Data({ withHpp, seeAll, email }: { withHpp: boolean; seeAll: boolean; email: string }) {
  const c = await getCtx();
  const pub = await getPublishedState(c);
  const model = readW3(c.engine.wb) ?? demoWorkload();
  const published: PublishedPrice[] = pub.rows.map(({ kode, kategori, pekerjaan, spesifikasi, satuan, minimum, acuan }) => ({ kode, kategori, pekerjaan, spesifikasi, satuan, minimum, acuan }));
  let hpp: Record<string, number> | null = null;
  if (withHpp) {
    hpp = {};
    c.snap.jobs.forEach((j) => { if (j.hpp !== null) hpp![j.kode.toUpperCase()] = j.hpp; });
  }
  const archive = (await getArchive(200)).filter((a) => seeAll || a.oleh === email);
  return (
    <>
      <ModeBanner items={[{ name: "Kalkulator HPP", mode: c.engine.mode, error: c.engine.error }, { name: "Control Panel", mode: c.store.mode, error: c.store.error }]} />
      <PageTitle
        no="06 · ESTIMASI"
        title="Estimasi"
        desc={<>Isi kolom kuning. Luasan, volume, rincian biaya format RB, replating, beban kerja B&amp;P dan kebutuhan bahan dihitung seketika dari model W3 dan harga terbit <span className="mono text-ink">{pub.active?.id ?? "—"}</span>. Semua harga belum PPN.</>}
      />
      <Estimator published={published} model={model} hpp={hpp} periodId={pub.active?.id ?? ""} />
      <History rows={archive} withHpp={withHpp} all={seeAll} />
    </>
  );
}

export default function EstimasiPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="estimasi.pakai">{(v) => <Data withHpp={v.perms.includes("estimasi.hpp")} seeAll={v.perms.includes("arsip.semua")} email={v.email} />}</Guard>
    </Suspense>
  );
}

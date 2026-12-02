import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getJobData, getStaffData, getStaffPeriods } from "@/lib/data";
import { DemoBanner, PageHeader } from "@/components/ui/primitives";
import { Guard, PageSkeleton } from "@/components/Guard";
import { Estimator } from "./Estimator";

export const metadata = { title: "Estimasi & Workload" };

async function EstimatorData({ withHpp, canRequest }: { withHpp: boolean; canRequest: boolean }) {
  "use cache";
  cacheLife("sheet");
  cacheTag("staff", "hpp");
  const [staff, per] = await Promise.all([getStaffData(), getStaffPeriods()]);
  let hpp: Record<string, number> | null = null;
  const modes = [staff.status];
  if (withHpp) {
    const job = await getJobData();
    modes.push(job.status);
    hpp = {};
    job.jobs.forEach((j) => { if (j.hpp !== null) hpp![j.kode.toUpperCase()] = j.hpp; });
  }
  const period = per.periods.find((p) => /BERLAKU/i.test(p.status)) ?? per.periods[per.periods.length - 1];
  return (
    <>
      <DemoBanner modes={modes} />
      <PageHeader
        eyebrow="Kerja · estimasi docking"
        title="Estimasi & Workload"
        desc={<>Isi kolom kuning. Luasan, volume, rincian biaya format RB, skenario replating, beban kerja B&amp;P dan kebutuhan bahan dihitung seketika dengan model W3 dan harga terbit <span className="font-mono text-ink">{period?.id ?? "—"}</span>. Semua harga belum PPN.</>}
      />
      <Estimator published={staff.published} model={staff.model} hpp={hpp} periodId={period?.id ?? ""} canRequest={canRequest} />
    </>
  );
}

export default function EstimasiPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="estimasi.pakai">
        {(v) => <EstimatorData withHpp={v.perms.includes("estimasi.hpp")} canRequest={v.perms.includes("approval.ajukan")} />}
      </Guard>
    </Suspense>
  );
}

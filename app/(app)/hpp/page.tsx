import { Suspense } from "react";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ModeBanner, PageTitle } from "@/components/ui/kit";
import { getCtx } from "@/lib/hpp/service";
import { HppExplorer } from "./HppExplorer";

export const metadata = { title: "Database HPP" };

async function Data() {
  const c = await getCtx();
  const jobs = c.snap.jobs;
  return (
    <>
      <ModeBanner items={[{ name: "Kalkulator HPP", mode: c.engine.mode, error: c.engine.error }]} />
      <PageTitle
        no="02 · HPP"
        title="Database HPP"
        desc="Seluruh pekerjaan dengan HPP hasil hitung dari Kalkulator HPP, termasuk perubahan parameter & consumable yang masih berupa draf. Klik baris untuk melihat komponen biayanya sampai ke rumus."
      />
      <HppExplorer jobs={jobs} />
    </>
  );
}

export default function HppPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="hpp.lihat">{() => <Data />}</Guard>
    </Suspense>
  );
}

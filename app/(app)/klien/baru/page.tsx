import { Suspense } from "react";
import { getScoringData } from "@/lib/data";
import { PageHeader } from "@/components/ui/primitives";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ProjectForm } from "./ProjectForm";

export const metadata = { title: "Input project" };

async function F() {
  const sc = await getScoringData();
  return <ProjectForm clients={sc.clients.map((c) => ({ name: c.client, tipe: c.tipe, final: c.final, level: c.level, n: c.jumlahProject }))} />;
}

export default function Page() {
  return (
    <>
      <PageHeader eyebrow="Client · INPUT FORM → DATA PROJECT" title="Input project baru" desc="Satu-satunya tempat input project. Kolom otomatis (⚡) di DATA PROJECT, skor, level, RFM dan pipeline dihitung ulang sendiri setelah tersimpan." />
      <Suspense fallback={<PageSkeleton />}>
        <Guard perm="project.input">{() => <F />}</Guard>
      </Suspense>
    </>
  );
}

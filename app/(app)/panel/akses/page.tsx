import { Suspense } from "react";
import { getPanelData } from "@/lib/panel";
import { Guard, PageSkeleton } from "@/components/Guard";
import { PanelModeBanner } from "../PanelModeBanner";
import { AccessMatrix } from "./AccessMatrix";

export const metadata = { title: "Matriks akses" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="panel.akses">{() => <M />}</Guard>
    </Suspense>
  );
}

async function M() {
  const d = await getPanelData();
  return (
    <>
      <PanelModeBanner mode={d.mode} error={d.error} />
      <AccessMatrix initial={d.matrix} />
    </>
  );
}

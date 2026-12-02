import { Suspense } from "react";
import { getPanelData } from "@/lib/panel";
import { Guard, PageSkeleton } from "@/components/Guard";
import { PanelModeBanner } from "../PanelModeBanner";
import { LogTable } from "./LogTable";

export const metadata = { title: "Log aktivitas" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="panel.log">{() => <L />}</Guard>
    </Suspense>
  );
}

async function L() {
  const d = await getPanelData();
  return (
    <>
      <PanelModeBanner mode={d.mode} error={d.error} />
      <LogTable logs={d.logs} />
    </>
  );
}

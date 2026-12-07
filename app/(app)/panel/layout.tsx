import { Suspense } from "react";
import { PageTitle } from "@/components/ui/kit";
import { ViewerShell } from "@/components/shell/ViewerShell";
import { PanelTabs } from "./PanelTabs";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageTitle no="07 · SISTEM" title="Control Panel" desc="Pengguna & level, matriks akses, log aktivitas, dan sambungan ke Kalkulator HPP, Accurate, serta Google Sheet penyimpanan. Semua perubahan tercatat." />
      <Suspense fallback={<div className="skeleton mb-4 h-10 w-2/3" />}>
        <ViewerShell>{(v) => <PanelTabs perms={v.perms} />}</ViewerShell>
      </Suspense>
      {children}
    </>
  );
}

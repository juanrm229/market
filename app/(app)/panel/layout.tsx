import { Suspense } from "react";
import { PageHeader } from "@/components/ui/primitives";
import { ViewerShell } from "@/components/shell/ViewerShell";
import { PanelTabs } from "./PanelTabs";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader eyebrow="Sistem · MNB Control Panel" title="Control Panel" desc="Pengguna & level, matriks akses, persetujuan harga di bawah minimum, log aktivitas dan integrasi spreadsheet. Semua tersimpan di Google Sheet “MNB Control Panel”." />
      <Suspense fallback={<div className="skeleton mb-4 h-11 w-2/3" />}>
        <ViewerShell>{(v) => <PanelTabs perms={v.perms} />}</ViewerShell>
      </Suspense>
      {children}
    </>
  );
}

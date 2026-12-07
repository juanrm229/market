import { Suspense } from "react";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ModeBanner, PageTitle } from "@/components/ui/kit";
import { accurateConfig } from "@/lib/accurate";
import { getCtx, resourceViews } from "@/lib/hpp/service";
import { ConsumableBoard } from "./ConsumableBoard";

export const metadata = { title: "Consumable" };

async function Data({ canEdit, canSync }: { canEdit: boolean; canSync: boolean }) {
  const c = await getCtx();
  const rows = resourceViews(c);
  const last = c.store.accurate.map((a) => a.diperbarui).sort().pop() ?? "";
  return (
    <>
      <ModeBanner items={[{ name: "Kalkulator HPP", mode: c.engine.mode, error: c.engine.error }, { name: "Control Panel", mode: c.store.mode, error: c.store.error }]} />
      <PageTitle
        no="04 · CONSUMABLE"
        title="Consumable"
        desc="Harga bahan habis pakai ditarik dari faktur pembelian Accurate lewat API, lalu masuk ke HPP. Harga yang melonjak di luar batas wajar masuk karantina dan tidak dipakai sampai ditinjau; Komersil/Lead dapat mengunci harga manual atau mengganti referensi barang."
      />
      <ConsumableBoard rows={rows} canEdit={canEdit} canSync={canSync} accurateReady={!!accurateConfig()} lastSync={last} />
    </>
  );
}

export default function ConsumablePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="consumable.lihat">{(v) => <Data canEdit={v.perms.includes("consumable.ubah")} canSync={v.perms.includes("accurate.sinkron")} />}</Guard>
    </Suspense>
  );
}

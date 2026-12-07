import { Suspense } from "react";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ModeBanner, PageTitle } from "@/components/ui/kit";
import { getCtx, getParamLog, paramViews } from "@/lib/hpp/service";
import { ParamEditor } from "./ParamEditor";

export const metadata = { title: "Parameter" };

async function Data({ canEdit }: { canEdit: boolean }) {
  const c = await getCtx();
  const params = paramViews(c).map(({ cell: _cell, ...p }) => p);
  const log = await getParamLog(150);
  return (
    <>
      <ModeBanner items={[{ name: "Kalkulator HPP", mode: c.engine.mode, error: c.engine.error }, { name: "Control Panel", mode: c.store.mode, error: c.store.error }]} />
      <PageTitle
        no="03 · PARAMETER"
        title="Parameter"
        desc="Asumsi yang menggerakkan seluruh HPP: tarif tenaga kerja, solar, margin, kurs, produktivitas. Ubah di sini — dampaknya dihitung ke semua pekerjaan sebelum diterapkan. Perubahan berstatus draf sampai Lead menerbitkan periode harga."
      />
      <ParamEditor params={params} log={log} canEdit={canEdit} />
    </>
  );
}

export default function ParameterPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="parameter.lihat">{(v) => <Data canEdit={v.perms.includes("parameter.ubah")} />}</Guard>
    </Suspense>
  );
}

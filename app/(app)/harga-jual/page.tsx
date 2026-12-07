import { Suspense } from "react";
import { Guard, PageSkeleton } from "@/components/Guard";
import { ModeBanner, PageTitle } from "@/components/ui/kit";
import { getMaterialList, sellPrice } from "@/lib/material";
import { effective, getCtx, getPublishedState } from "@/lib/hpp/service";
import { stamp } from "@/lib/panel";
import { PriceBook, type MatRow, type PriceRow } from "./PriceBook";

export const metadata = { title: "Harga Jual" };

async function Data({ canDraft, canPublish, canCost }: { canDraft: boolean; canPublish: boolean; canCost: boolean }) {
  const c = await getCtx();
  const [pub, mats] = await Promise.all([getPublishedState(c), getMaterialList()]);
  const draft = new Map(c.snap.jobs.map((j) => [j.kode, j]));
  const rows: PriceRow[] = pub.rows.map((p) => {
    const d = draft.get(p.kode);
    return {
      kode: p.kode, kategori: p.kategori, pekerjaan: p.pekerjaan, spesifikasi: p.spesifikasi, satuan: p.satuan, minimum: p.minimum, acuan: p.acuan,
      draftMin: canDraft ? (d?.minimum ?? null) : null,
      draftAcuan: canDraft ? (d?.acuan ?? null) : null,
      hpp: canCost ? (d?.hpp ?? null) : null,
    };
  });
  const markup = pub.active?.markup ?? effective(c, "MARKUP_MATERIAL");
  const materials: MatRow[] = mats.materials.map((m) => ({
    kode: m.kode, nama: m.nama, kategori: m.kategori, satuan: m.satuan, jual: sellPrice(m.harga, markup), tgl: m.tgl, beli: canCost ? m.harga : null,
  }));
  const changed = rows.filter((r) => r.draftAcuan !== null && Math.abs(r.draftAcuan - r.acuan) > 0.5).length;
  const month = stamp().slice(0, 7);
  const n = pub.periods.filter((p) => p.id.includes(month.replace("-", "-"))).length;
  const suggest = `DH-${month} Rev.${String(n).padStart(2, "0")}`;
  return (
    <>
      <ModeBanner items={[{ name: "Kalkulator HPP", mode: c.engine.mode, error: c.engine.error }, { name: "Control Panel", mode: c.store.mode, error: c.store.error }, { name: "Accurate Live (material)", mode: mats.mode, error: mats.error }]} />
      <PageTitle
        no="05 · HARGA JUAL"
        title="Harga Jual"
        desc="Acuan harga resmi perusahaan. Staff memakai harga yang telah diterbitkan Lead Marketing; draf dari perubahan parameter/consumable baru menjadi acuan setelah periode diterbitkan."
      />
      <PriceBook
        rows={rows} materials={materials} periods={pub.periods} active={pub.active} markup={markup} matMode={mats.mode}
        changed={changed} canDraft={canDraft} canPublish={canPublish} canCost={canCost} suggestId={suggest} today={stamp().slice(0, 10)}
      />
    </>
  );
}

export default function HargaJualPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="harga.jual">{(v) => <Data canDraft={v.perms.includes("harga.draf")} canPublish={v.perms.includes("harga.terbit")} canCost={v.perms.includes("hpp.lihat")} />}</Guard>
    </Suspense>
  );
}

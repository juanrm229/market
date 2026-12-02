import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getMaterialData, getStaffMaterial } from "@/lib/data";
import { materialStats, monthlyChanges } from "@/lib/insights";
import { fmt } from "@/lib/format";
import { Delta, DemoBanner, PageHeader, Tile } from "@/components/ui/primitives";
import { Columns, GroupedBars } from "@/components/charts/Charts";
import { Guard, PageSkeleton } from "@/components/Guard";
import { MaterialExplorer } from "./MaterialExplorer";

export const metadata = { title: "Material Terbaru" };

async function Content({ beli }: { beli: boolean }) {
  "use cache";
  cacheLife("sheet");
  cacheTag(beli ? "accurate" : "staff");
  const d = beli ? await getMaterialData() : null;
  const s = beli ? null : await getStaffMaterial();
  const materials = d?.materials ?? s!.materials;
  const ms = materialStats(materials);
  const cats = [...new Set(materials.map((m) => m.kategori))].sort();
  const latest = [...materials].filter((m) => m.tgl).sort((a, b) => (b.tgl ?? "").localeCompare(a.tgl ?? "")).slice(0, 10);
  const status = (d ?? s)!.status;

  return (
    <>
      <DemoBanner modes={[status]} />
      <PageHeader
        eyebrow={beli ? "Database · Accurate Live (harga beli)" : "Database · harga jual material"}
        title="Material Terbaru"
        desc={
          beli
            ? "Harga beli dari faktur Accurate + arsip Overall Pricelist: harga terbaru, sebelumnya, rentang 12 bulan, vendor, umur harga dan stok gudang. Dipakai Kalkulator HPP secara live."
            : "Harga jual material ke pelanggan (sudah termasuk markup yang ditetapkan Lead Marketing), perubahan harga dan rentang 12 bulan. Sama dengan DATABASE MATERIAL di Staff Workspace."
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <K label="Total material" v={fmt.n(ms.total)} s={`${fmt.n(ms.accurate)} dari faktur Accurate`} />
        <K label="Harga segar ≤ 90 hari" v={fmt.n(ms.segar)} s={`${fmt.n(ms.cek)} perlu cek · ${fmt.n(ms.lama)} > 1 th`} />
        <K label="Naik · 30 hari" v={fmt.n(ms.naik.length)} s={<>median <Delta v={ms.medianNaik} /></>} />
        <K label="Turun · 30 hari" v={fmt.n(ms.turun.length)} s={<>median <Delta v={ms.medianTurun} /></>} />
        <K label="Harga terakhir masuk" v={fmt.dateShort(latest[0]?.tgl)} s={latest[0]?.nama ?? "–"} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Tile className={beli ? "lg:col-span-4" : "lg:col-span-5"} no="Umur harga" title="Seberapa baru harga yang dipakai" source={beli ? "accurate" : "staff"}>
          <Columns data={ms.ageBuckets} x="b" y="n" name="Material" color="var(--s1)" highlightKeys={["1–2 th", ">2 th"]} />
          <p className="mt-1 text-[11.5px] text-ink-3">Merah = harga lebih dari 1 tahun, cek ulang sebelum dipakai di penawaran.</p>
        </Tile>
        {d && (
          <Tile className="lg:col-span-4" no="Dinamika" title="Perubahan harga beli per bulan" source="accurate">
            <GroupedBars data={monthlyChanges(d.purchases, 12)} x="ym" height={200} series={[{ key: "naik", name: "Naik", color: "var(--s8)" }, { key: "turun", name: "Turun", color: "var(--s1)" }]} />
          </Tile>
        )}
        <Tile className={beli ? "lg:col-span-4" : "lg:col-span-7"} no="Material terbaru" title="Harga yang paling baru masuk" source={beli ? "accurate" : "staff"}>
          <ul className="scroll-thin max-h-[250px] divide-y divide-line overflow-y-auto">
            {latest.map((m) => (
              <li key={m.key} className="flex items-center gap-3 py-2 text-[12.5px]">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{m.nama}</div>
                  <div className="truncate text-ink-3">{fmt.dateShort(m.tgl)} · {m.kategori}{beli && m.vendor ? ` · ${m.vendor}` : ""}</div>
                </div>
                <div className="text-right"><div className="num">{fmt.rp(m.harga)}</div><Delta v={m.perubahan} className="text-[11.5px]" /></div>
              </li>
            ))}
          </ul>
        </Tile>
      </div>
      <div className="mt-4">
        <MaterialExplorer materials={materials} categories={cats} beli={beli} />
      </div>
    </>
  );
}

function K({ label, v, s }: { label: string; v: string; s: React.ReactNode }) {
  return (
    <div className="tile p-4">
      <div className="text-[11.5px] font-medium text-ink-2">{label}</div>
      <div className="num mt-1.5 truncate text-[26px] font-light tracking-tight">{v}</div>
      <div className="mt-1 truncate text-[11.5px] text-ink-3">{s}</div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="material.jual">{(v) => <Content beli={v.perms.includes("material.beli")} />}</Guard>
    </Suspense>
  );
}

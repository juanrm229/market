import { getCtx } from "@/lib/hpp/service";
import { TitleBlock } from "@/components/ui/kit";

/** Kotak keterangan gambar di dasar tiap lembar: periode, set parameter, sumber, sinkron. */
export async function AppTitleBlock() {
  const c = await getCtx();
  const active = [...c.store.periods].reverse().find((p) => p.status === "BERLAKU");
  const changed = c.store.params.length;
  const when = new Date(c.engine.loadedAt + 7 * 3600_000).toISOString().slice(11, 16);
  return (
    <TitleBlock
      cells={[
        { k: "Periode terbit", v: active ? active.id : "belum ada", mono: true },
        { k: "Set parameter", v: changed ? `${changed} diubah dari Kalkulator` : "sama dengan Kalkulator" },
        { k: "Sumber HPP", v: c.engine.mode === "live" ? `Kalkulator HPP · ${c.engine.stats?.sheets ?? "?"} sheet` : c.engine.mode === "demo" ? "Data demo (sintetis)" : "Gagal baca · demo" },
        { k: "Dimuat", v: `${when} WIB`, mono: true },
      ]}
    />
  );
}

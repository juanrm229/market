import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { batchGet, isLive } from "./google";
import { date, findHeaderRow, frac, int, num, pick, str, table } from "./parse";
import { demoMaterials } from "./demo/data";
import type { Material } from "./types";

/** Daftar harga beli material (HARGA AKTUAL, Accurate Live). Dasar harga jual material. */
export async function getMaterialList(): Promise<{ mode: "live" | "demo" | "error"; error?: string; materials: Material[] }> {
  "use cache";
  cacheLife("sheet");
  cacheTag("accurate");
  const demo = () => demoMaterials(new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z")).materials;
  if (!isLive("accurate")) return { mode: "demo", materials: demo() };
  try {
    const [ha] = await batchGet("accurate", ["'HARGA AKTUAL'!A1:X"]);
    const materials = table(ha, findHeaderRow(ha, "Nama material"))
      .map((r): Material => {
        const kode = str(pick(r, "Kode Accurate"));
        const nama = str(pick(r, "Nama material"));
        return {
          key: str(pick(r, "key")) || (kode ? `K:${kode}` : `N:${nama}`),
          kode, nama,
          kategori: str(pick(r, "Kategori")) || "Lainnya",
          satuan: str(pick(r, "Satuan")),
          harga: num(pick(r, "Harga aktual")) ?? 0,
          tgl: date(pick(r, "Tgl harga")),
          vendor: "",
          sumber: str(pick(r, "Sumber")),
          hargaSebelum: num(pick(r, "Harga sebelumnya")),
          tglSebelum: date(pick(r, "Tgl harga sebelumnya")),
          perubahan: frac(pick(r, "Perubahan")),
          min12: num(pick(r, "Termurah 12 bln")),
          avg12: num(pick(r, "Rata-rata 12 bln")),
          max12: num(pick(r, "Termahal 12 bln")),
          vendorTermurah: "",
          jumlahBeli: int(pick(r, "Jumlah beli")),
          umurHari: num(pick(r, "Umur harga (hari)")),
          status: str(pick(r, "Status harga")),
          stok: null,
        };
      })
      .filter((m) => m.nama && m.harga > 0);
    return { mode: "live", materials };
  } catch (e) {
    console.error("[material]", e);
    return { mode: "error", error: e instanceof Error ? e.message : String(e), materials: demo() };
  }
}

/** Harga jual = harga beli × (1 + markup), dibulatkan ke atas per Rp 100. */
export const sellPrice = (buy: number, markup: number) => Math.ceil((buy * (1 + markup)) / 100 - 1e-9) * 100;

/* Penelusuran sheet: mulai dari sheet awal, muat semua sheet & named range yang dirujuk rumus
   sampai tertutup (closure). Murni (tanpa I/O sendiri) → bisa diuji dengan data lokal. */
import { Workbook, type ApiNamedRange, type ApiSheet } from "./workbook.ts";

export const START_SHEETS = ["DB_HARGA", "DB_DETAIL", "PARAMETER", "02 PARAMETER", "HARGA MATERIAL"];
/** Dimuat bila ada (model workload untuk halaman Estimasi). */
export const OPTIONAL_SHEETS = ["W3 DATA WORKLOAD"];
/** Batasi kolom untuk sheet besar agar unduhan ringan. */
export const SHEET_CAPS: Record<string, string> = { DB_DETAIL: "A:Q", "CORE ACC": "A:N" };
/** Tidak pernah dimuat walau dirujuk (sumber IMPORTRANGE / sangat besar & tidak ikut hitung). */
const SKIP = new Set(["BOM", "BOM_KERJA", "BOM_REKON", "BOM_ARSIP", "CORE RELASI", "PUSAT BOM", "RIWAYAT HARGA", "HARGA AKTUAL", "PENGATURAN"]);

const SHEET_REF = /'([^']+)'!|(?<![A-Za-z0-9_'.])([A-Za-z0-9_]+)!/g;
const WORD = /[A-Za-z_][A-Za-z0-9_.]*/g;

export interface Meta {
  sheets: { properties: { sheetId: number; title: string } }[];
  namedRanges?: ApiNamedRange[];
}

export async function crawlWorkbook(meta: Meta, fetchSheet: (title: string) => Promise<ApiSheet[]>): Promise<{ wb: Workbook; loaded: string[] }> {
  const idToTitle = new Map(meta.sheets.map((s) => [s.properties.sheetId, s.properties.title]));
  const titles = new Map(meta.sheets.map((s) => [s.properties.title.toLowerCase(), s.properties.title]));
  const names = meta.namedRanges ?? [];
  const nameSheet = new Map<string, string>();
  for (const n of names) {
    const t = idToTitle.get(n.range.sheetId ?? 0);
    if (t) nameSheet.set(n.name.toUpperCase(), t);
  }
  const missing = START_SHEETS.filter((n) => !titles.has(n.toLowerCase()));
  if (missing.length) throw new Error(`Sheet wajib tidak ditemukan di Kalkulator HPP: ${missing.join(", ")}`);

  const wb = new Workbook();
  const loaded = new Set<string>();
  const order: string[] = [];
  let wave = [...START_SHEETS, ...OPTIONAL_SHEETS].filter((n) => titles.has(n.toLowerCase())).map((n) => titles.get(n.toLowerCase())!);
  while (wave.length) {
    const fresh = wave.filter((n) => !loaded.has(n.toLowerCase()));
    fresh.forEach((n) => {
      loaded.add(n.toLowerCase());
      order.push(n);
    });
    const got = await Promise.all(fresh.map((t) => fetchSheet(t)));
    const next = new Set<string>();
    for (const sheets of got) {
      for (const api of sheets) {
        const sh = wb.ingestSheet(api);
        for (const row of sh.grid) {
          if (!row) continue;
          for (const cell of row) {
            if (!cell?.f) continue;
            for (const m of cell.f.matchAll(SHEET_REF)) {
              const t = titles.get((m[1] ?? m[2]).toLowerCase());
              if (t && !loaded.has(t.toLowerCase()) && !SKIP.has(t)) next.add(t);
            }
            for (const m of cell.f.matchAll(WORD)) {
              const t = nameSheet.get(m[0].toUpperCase());
              if (t && !loaded.has(t.toLowerCase()) && !SKIP.has(t)) next.add(t);
            }
          }
        }
      }
    }
    wave = [...next];
  }
  wb.ingestNames(names, idToTitle);
  return { wb, loaded: order };
}

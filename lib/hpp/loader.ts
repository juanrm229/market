import "server-only";
import { sheetsGrid, sheetsMeta } from "../google";
import { SHEET_CAPS, crawlWorkbook } from "./crawl";
import type { Workbook } from "./workbook";

export interface LoadStats {
  sheets: number;
  names: number;
  cells: number;
  ms: number;
  loaded: string[];
}

export async function loadHppWorkbook(): Promise<{ wb: Workbook; stats: LoadStats }> {
  const t0 = Date.now();
  const meta = await sheetsMeta("hpp");
  const { wb, loaded } = await crawlWorkbook(meta, (title) => {
    const q = title.replace(/'/g, "''");
    const cap = SHEET_CAPS[title];
    return sheetsGrid("hpp", cap ? `'${q}'!${cap}` : `'${q}'`);
  });
  let cells = 0;
  for (const s of wb.sheets.values()) for (const r of s.grid) cells += r ? r.length : 0;
  return { wb, stats: { sheets: wb.sheets.size, names: wb.names.size, cells, ms: Date.now() - t0, loaded } };
}

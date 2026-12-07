/* Model workload (W3) dibaca dari sheet "W3 DATA WORKLOAD": koefisien per grup kapal,
   median harga pasar RB dan data kalibrasi proyek. Port dari bacaan lama Staff Workspace. */
import { XError, type Value } from "./formula.ts";
import type { Workbook } from "./workbook.ts";
import type { CalibrationShip, GroupCoef, RbMedian, WorkloadModel } from "../types.ts";

const SHEET = "W3 DATA WORKLOAD";
const n = (v: Value): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const s = (v: Value): string => (v === null || v instanceof XError ? "" : String(v).trim());

export function readW3(wb: Workbook): WorkloadModel | null {
  const sh = wb.sheet(SHEET);
  if (!sh) return null;
  const cell = (r: number, c: number) => wb.cell(SHEET, r, c);
  const coef: Partial<Record<"TUG" | "BARGE", GroupCoef>> = {};
  const rbMedians: RbMedian[] = [];
  const calibration: CalibrationShip[] = [];
  const KEYS: (keyof GroupCoef)[] = ["k", "tau", "s", "N", "bwh", "rasioBot", "rasioTop", "zincA", "zincB", "hariDasar", "hariPerTon", "dLo", "dHi", "sandar", "airPerHari", "limbahPerM2", "p25", "p50", "p75", "p90", "n", "mape", "mape90", "mapeTop", "lMin", "lMax"];

  for (let r = 0; r < sh.rows; r++) {
    const b = s(cell(r, 1));
    const c = s(cell(r, 2));
    if (b === "Grup" && c.startsWith("k bottom")) {
      for (let k = r + 1; k <= r + 2; k++) {
        const g = s(cell(k, 1)).toUpperCase();
        if (g !== "TUG" && g !== "BARGE") continue;
        const o: Record<string, number | string> = { grup: g };
        KEYS.forEach((key, i) => (o[key] = n(cell(k, 2 + i))));
        coef[g] = o as unknown as GroupCoef;
      }
    }
    if (b === "Kode" && c.startsWith("Uraian")) {
      for (let k = r + 1; k < sh.rows && s(cell(k, 1)).startsWith("RB-"); k++) {
        rbMedians.push({ kode: s(cell(k, 1)), uraian: s(cell(k, 2)), satuan: s(cell(k, 3)), tb: n(cell(k, 4)), tongkang: n(cell(k, 5)) });
      }
    }
    if (b === "Kapal" && c === "Tipe") {
      const head = new Map<string, number>();
      for (let j = 1; j < 30; j++) head.set(s(cell(r, j)), j);
      const col = (name: string) => head.get(name) ?? -1;
      for (let k = r + 1; k < sh.rows && s(cell(k, 1)); k++) {
        const g = s(cell(k, col("Grup"))).toUpperCase() === "TUG" ? "TUG" : "BARGE";
        const L = n(cell(k, col("L (m)")));
        if (L <= 0) continue;
        const v = (name: string) => {
          const x = cell(k, col(name));
          return typeof x === "number" ? x : null;
        };
        calibration.push({ kapal: s(cell(k, 1)), tipe: s(cell(k, col("Tipe"))), grup: g, L, B: n(cell(k, col("B (m)"))), D: n(cell(k, col("D (m)"))), bottomRb: n(cell(k, col("Bottom RB (m2)"))), hariRb: v("Hari dock RB"), replatingRb: v("Replating RB (kg)"), nilaiRb: v("Nilai RB (Rp)") });
      }
    }
  }
  if (!coef.TUG || !coef.BARGE) return null;
  return { coef: { TUG: coef.TUG, BARGE: coef.BARGE }, rbMedians, calibration };
}

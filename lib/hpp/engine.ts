import "server-only";
import { connection } from "next/server";
import { isLive } from "../google";
import { buildDemoWorkbook } from "./demo-workbook";
import { loadHppWorkbook, type LoadStats } from "./loader";
import {
  applyOverrides, diffSnapshots, readDetail, readParams, snapshot,
  type AccurateMap, type DetailLine, type Impact, type Overrides, type ParamDef, type Snapshot,
} from "./model";
import type { Workbook } from "./workbook";

/** Parameter milik situs (tidak ada di Kalkulator HPP). */
export const SITE_PARAMS: ParamDef[] = [
  {
    key: "MARKUP_MATERIAL",
    label: "Markup harga jual material ke pelanggan",
    group: "Harga jual material",
    unit: "%",
    jenis: "KEBIJAKAN",
    note: "Harga jual material = harga beli terbaru × (1 + markup), dibulatkan ke atas per Rp 100. Sebelum PPN.",
    kind: "percent",
    base: 0.15,
    baseline: 0.15,
    source: "SITUS",
    cell: null,
  },
];

export interface EngineState {
  wb: Workbook;
  params: ParamDef[];
  mode: "live" | "demo" | "error";
  error?: string;
  loadedAt: number;
  stats?: LoadStats;
  applied: string;
  snaps: Map<string, Snapshot>;
}

const g = globalThis as unknown as { __hppEngine?: { state?: EngineState; loading?: Promise<EngineState> } };
const TTL = 10 * 60_000;

function fresh(wb: Workbook, mode: EngineState["mode"], error?: string, stats?: LoadStats): EngineState {
  return { wb, params: [...readParams(wb), ...SITE_PARAMS], mode, error, loadedAt: Date.now(), stats, applied: "", snaps: new Map() };
}

export async function getEngine(force = false): Promise<EngineState> {
  await connection(); // hasil hitung bergantung waktu & memori proses → selalu saat request
  const slot = (g.__hppEngine ??= {});
  if (!force && slot.state && Date.now() - slot.state.loadedAt < TTL) return slot.state;
  if (slot.loading) return slot.loading;
  slot.loading = (async () => {
    try {
      if (!isLive("hpp")) {
        slot.state = fresh(buildDemoWorkbook(), "demo");
        return slot.state;
      }
      const { wb, stats } = await loadHppWorkbook();
      slot.state = fresh(wb, "live", undefined, stats);
      return slot.state;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[hpp:engine]", msg);
      if (slot.state) {
        slot.state = { ...slot.state, error: msg, loadedAt: Date.now() - TTL + 60_000 }; // coba lagi 1 menit
        return slot.state;
      }
      slot.state = fresh(buildDemoWorkbook(), "error", msg);
      slot.state.loadedAt = Date.now() - TTL + 60_000;
      return slot.state;
    } finally {
      slot.loading = undefined;
    }
  })();
  return slot.loading;
}

const keyOf = (ov: Overrides, accurate: AccurateMap | null, stamp: string) => JSON.stringify([ov, stamp, accurate ? Object.keys(accurate).length : 0]);

/** Pastikan workbook dalam keadaan (override, harga Accurate) tertentu. Sinkron. */
export function ensureState(e: EngineState, ov: Overrides, accurate: AccurateMap | null, stamp: string) {
  const key = keyOf(ov, accurate, stamp);
  if (e.applied !== key) {
    applyOverrides(e.wb, e.params, ov, accurate);
    e.applied = key;
  }
  return key;
}

export function compute(e: EngineState, ov: Overrides, accurate: AccurateMap | null, stamp: string): Snapshot {
  const key = keyOf(ov, accurate, stamp);
  const hit = e.snaps.get(key);
  if (hit) return hit;
  ensureState(e, ov, accurate, stamp);
  const snap = snapshot(e.wb, e.params);
  e.snaps.set(key, snap);
  if (e.snaps.size > 4) e.snaps.delete(e.snaps.keys().next().value!);
  return snap;
}

export function detailOf(e: EngineState, ov: Overrides, accurate: AccurateMap | null, stamp: string, kode: string): DetailLine[] {
  ensureState(e, ov, accurate, stamp);
  return readDetail(e.wb, kode);
}

export function impactOf(e: EngineState, active: Overrides, scenario: Overrides, accurate: AccurateMap | null, stamp: string): { impact: Impact; scenario: Snapshot } {
  const before = compute(e, active, accurate, stamp);
  ensureState(e, scenario, accurate, stamp);
  const after = snapshot(e.wb, e.params);
  return { impact: diffSnapshots(before, after), scenario: after };
}

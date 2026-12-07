/* Lapisan domain di atas Workbook: parameter, consumable (HARGA MATERIAL), pekerjaan (DB_HARGA)
   dan rincian komponen (DB_DETAIL). Semua fungsi sinkron: aman dipakai berurutan pada satu
   Workbook bersama (override → reset → baca) tanpa risiko balapan antar request. */
import { XError, colIndex, type Value } from "./formula.ts";
import type { Workbook } from "./workbook.ts";

/* ═════════ tipe ═════════ */
export interface ParamDef {
  key: string;
  label: string;
  group: string;
  unit: string;
  jenis: string; // INPUT | KEBIJAKAN | AKTUAL
  note: string;
  kind: "number" | "percent" | "date";
  base: number;
  baseline: number | null;
  source: "PARAMETER" | "02 PARAMETER" | "SITUS";
  /** null = parameter situs (tidak ada sel di Kalkulator HPP). */
  cell: { sheet: string; r: number; c: number } | null;
}

export interface ResourceDef {
  code: string;
  hm: string; // nama named range, mis. HM_ELEK ("" bila tidak dipakai rumus)
  name: string;
  section: string;
  unitBuy: string;
  perBuy: number | null;
  unitBase: string;
  group: string; // BAJA | LAS | GAS | CAT | LAIN
  ref: string; // kode/nama di Accurate
  factor: number | null;
  locked: boolean;
  manual: number | null;
  manualDate: number | null;
  manualVendor: string;
  derived: boolean;
  row: number;
}

export type PriceState = "LIVE" | "MANUAL" | "KARANTINA" | "TANPA REFERENSI" | "TURUNAN";
export interface ResourceRow extends ResourceDef {
  live: number | null;
  liveDate: number | null;
  liveVendor: string;
  used: number | null; // harga beli dipakai / satuan beli
  usedVendor: string;
  perBase: number | null; // Rp / satuan dasar setelah indeks
  diff: number | null; // live vs manual
  status: string;
  state: PriceState;
}

export interface JobRow {
  kode: string;
  kategori: string;
  pekerjaan: string;
  spesifikasi: string;
  satuan: string;
  hpp: number | null;
  minimum: number | null;
  buka: number | null;
  rb: number | null;
  nRb: number;
  ratio: number | null;
  pembanding: string;
  batasAtas: number | null;
  bersaing: number | null;
  acuan: number | null;
  markup: number | null;
  status: string;
  keyakinan: string;
  catatan: string;
  sumber: string;
  hppBase: number | null;
  hppDelta: number | null;
  acuanBase: number | null;
  acuanDelta: number | null;
  marginMin: number | null;
  kredit: number;
  net: number | null;
}

export interface DetailLine {
  kelompok: string;
  komponen: string;
  biaya: number | null;
  penjelasan: string;
  rumus: string;
  lokasi: string;
}

export interface Overrides {
  params: Record<string, number>;
  resources: Record<string, { manual?: number | null; locked?: boolean; ref?: string; factor?: number | null }>;
}
export interface AccuratePrice {
  price: number; // harga per satuan Accurate, non-PPN
  date: number | null; // serial tanggal Sheets
  vendor: string;
  source: string;
  name?: string; // nama barang di Accurate
  unit?: string; // satuan di faktur
}
export type AccurateMap = Record<string, AccuratePrice>; // kunci: kode/nama (lowercase)

export const EMPTY_OVERRIDES: Overrides = { params: {}, resources: {} };

/* ═════════ util ═════════ */
const num = (v: Value): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: Value): string => (v === null || v instanceof XError ? "" : String(v).trim());
const NAME_RE = /^[A-Z][A-Z0-9_]+$/;

export function serialToIso(n: number | null): string | null {
  if (n === null || n < 20000 || n > 80000) return null;
  return new Date((n - 25569) * 86400_000).toISOString().slice(0, 10);
}
export function isoToSerial(iso: string): number {
  return Math.floor(Date.parse(iso + "T00:00:00Z") / 86400_000) + 25569;
}

/* ═════════ parameter ═════════ */
export function readParams(wb: Workbook): ParamDef[] {
  const out = new Map<string, ParamDef>();
  const p = wb.sheet("PARAMETER");
  if (p) {
    let group = "Umum";
    for (let r = 0; r < p.rows; r++) {
      const b = str(wb.cell(p.name, r, 1));
      const c = str(wb.cell(p.name, r, 2));
      const dRaw = wb.raw(p.name, r, 3);
      if (b && !c && !dRaw) {
        group = b;
        continue;
      }
      if (!NAME_RE.test(c) || !dRaw || dRaw.f !== undefined || typeof dRaw.v !== "number") continue;
      const unit = str(wb.cell(p.name, r, 4));
      out.set(c, {
        key: c,
        label: b,
        group,
        unit,
        jenis: "INPUT",
        note: str(wb.cell(p.name, r, 5)),
        kind: unit === "tanggal" ? "date" : unit.includes("%") ? "percent" : "number",
        base: dRaw.v,
        baseline: num(wb.cell(p.name, r, 6)),
        source: "PARAMETER",
        cell: { sheet: p.name, r, c: 3 },
      });
    }
  }
  const q = wb.sheet("02 PARAMETER");
  if (q) {
    let group = "Umum";
    for (let r = 0; r < q.rows; r++) {
      const a = str(wb.cell(q.name, r, 0));
      const name = str(wb.cell(q.name, r, 1));
      if (/^[A-Z]\.\s/.test(a) && !name) {
        group = a.replace(/^[A-Z]\.\s*/, "");
        continue;
      }
      const dRaw = wb.raw(q.name, r, 3);
      const jenis = str(wb.cell(q.name, r, 5)).toUpperCase();
      if (!NAME_RE.test(name) || out.has(name) || !dRaw || dRaw.f !== undefined || typeof dRaw.v !== "number") continue;
      if (!["INPUT", "KEBIJAKAN", "AKTUAL"].includes(jenis)) continue;
      const unit = str(wb.cell(q.name, r, 4));
      out.set(name, {
        key: name,
        label: str(wb.cell(q.name, r, 2)),
        group,
        unit,
        jenis,
        note: str(wb.cell(q.name, r, 6)),
        kind: unit === "tanggal" ? "date" : unit.includes("%") ? "percent" : "number",
        base: dRaw.v,
        baseline: null,
        source: "02 PARAMETER",
        cell: { sheet: q.name, r, c: 3 },
      });
    }
  }
  return [...out.values()];
}

/* ═════════ consumable & material (HARGA MATERIAL) ═════════ */
const HM = "HARGA MATERIAL";
const HM_COL = { code: 0, hm: 1, name: 2, unitBuy: 3, used: 4, usedDate: 5, usedVendor: 6, perBuy: 7, unitBase: 8, perBase: 9, idx: 11, ref: 12, factor: 13, live: 14, liveDate: 15, liveVendor: 16, lock: 17, manual: 18, manualDate: 19, manualVendor: 20, diff: 21, status: 22 };

export function readResources(wb: Workbook): ResourceRow[] {
  const sh = wb.sheet(HM);
  if (!sh) return [];
  const out: ResourceRow[] = [];
  let section = "";
  for (let r = 4; r < sh.rows; r++) {
    const code = str(wb.cell(HM, r, HM_COL.code));
    const name = str(wb.cell(HM, r, HM_COL.name));
    if (code && !name) {
      section = code;
      continue;
    }
    if (!code || !name) continue;
    const manual = num(wb.cell(HM, r, HM_COL.manual));
    const locked = wb.cell(HM, r, HM_COL.lock) === true;
    const unitBuy = str(wb.cell(HM, r, HM_COL.unitBuy));
    const live = num(wb.cell(HM, r, HM_COL.live));
    const used = num(wb.cell(HM, r, HM_COL.used));
    const ref = str(wb.cell(HM, r, HM_COL.ref));
    const derived = !unitBuy && manual === null;
    const diff = num(wb.cell(HM, r, HM_COL.diff));
    let state: PriceState;
    if (derived) state = "TURUNAN";
    else if (!ref) state = "TANPA REFERENSI";
    else if (locked) state = "MANUAL";
    else if (live !== null && used !== null && Math.abs(live - used) < 0.005) state = "LIVE";
    else if (live !== null) state = "KARANTINA";
    else state = "MANUAL";
    out.push({
      code,
      hm: str(wb.cell(HM, r, HM_COL.hm)),
      name,
      section,
      unitBuy,
      perBuy: num(wb.cell(HM, r, HM_COL.perBuy)),
      unitBase: str(wb.cell(HM, r, HM_COL.unitBase)),
      group: str(wb.cell(HM, r, HM_COL.idx)),
      ref,
      factor: num(wb.cell(HM, r, HM_COL.factor)),
      locked,
      manual,
      manualDate: num(wb.cell(HM, r, HM_COL.manualDate)),
      manualVendor: str(wb.cell(HM, r, HM_COL.manualVendor)),
      derived,
      row: r,
      live,
      liveDate: num(wb.cell(HM, r, HM_COL.liveDate)),
      liveVendor: str(wb.cell(HM, r, HM_COL.liveVendor)),
      used,
      usedVendor: str(wb.cell(HM, r, HM_COL.usedVendor)),
      perBase: num(wb.cell(HM, r, HM_COL.perBase)),
      diff,
      status: str(wb.cell(HM, r, HM_COL.status)),
      state,
    });
  }
  return out;
}

/** Nilai awal (dari sheet, sebelum override) untuk membandingkan "diubah". */
export function baseResourceDefs(wb: Workbook): ResourceDef[] {
  wb.clearOverrides();
  wb.reset();
  return readResources(wb).map(({ live: _l, liveDate: _ld, liveVendor: _lv, used: _u, usedVendor: _uv, perBase: _pb, diff: _d, status: _s, state: _st, ...def }) => def);
}

/* ═════════ pekerjaan (DB_HARGA) ═════════ */
const DB = "DB_HARGA";
export function readJobs(wb: Workbook): JobRow[] {
  const sh = wb.sheet(DB);
  if (!sh) return [];
  const out: JobRow[] = [];
  for (let r = 4; r < sh.rows; r++) {
    const kode = str(wb.cell(DB, r, 0));
    if (!/^[A-Z]{1,4}-/.test(kode)) continue;
    const c = (i: number) => wb.cell(DB, r, i);
    out.push({
      kode,
      kategori: str(c(1)),
      pekerjaan: str(c(2)),
      spesifikasi: str(c(3)),
      satuan: str(c(4)),
      hpp: num(c(5)),
      minimum: num(c(6)),
      buka: num(c(7)),
      rb: num(c(8)),
      nRb: num(c(9)) ?? 0,
      ratio: num(c(10)),
      pembanding: str(c(11)),
      batasAtas: num(c(12)),
      bersaing: num(c(13)),
      acuan: num(c(14)),
      markup: num(c(15)),
      status: str(c(16)),
      keyakinan: str(c(17)),
      catatan: str(c(18)),
      sumber: str(c(19)),
      hppBase: num(c(21)),
      hppDelta: num(c(22)),
      acuanBase: num(c(23)),
      acuanDelta: num(c(24)),
      marginMin: num(c(25)),
      kredit: num(c(28)) ?? 0,
      net: num(c(29)),
    });
  }
  return out;
}

/* ═════════ rincian komponen (DB_DETAIL) ═════════ */
const detailIndex = new WeakMap<Workbook, Map<string, number[]>>();
function indexDetail(wb: Workbook): Map<string, number[]> {
  let m = detailIndex.get(wb);
  if (m) return m;
  m = new Map();
  const sh = wb.sheet("DB_DETAIL");
  if (sh) {
    for (let r = 1; r < sh.rows; r++) {
      const raw = sh.grid[r]?.[0];
      const k = raw && typeof raw.v === "string" ? raw.v : "";
      if (!k) continue;
      (m.get(k) ?? m.set(k, []).get(k)!).push(r);
    }
  }
  detailIndex.set(wb, m);
  return m;
}
export function readDetail(wb: Workbook, kode: string): DetailLine[] {
  const rows = indexDetail(wb).get(kode) ?? [];
  return rows.map((r) => ({
    kelompok: str(wb.cell("DB_DETAIL", r, 1)),
    komponen: str(wb.cell("DB_DETAIL", r, 2)),
    biaya: num(wb.cell("DB_DETAIL", r, 3)),
    penjelasan: str(wb.cell("DB_DETAIL", r, 4)),
    rumus: str(wb.cell("DB_DETAIL", r, 5)),
    lokasi: str(wb.cell("DB_DETAIL", r, 6)),
  }));
}

/* ═════════ override ═════════ */
export function lookupAccurate(map: AccurateMap | null, ref: string): AccuratePrice | undefined {
  if (!map || !ref) return undefined;
  return map[ref.trim().toLowerCase()];
}

/** Terapkan override ke workbook (sinkron) lalu reset memo. */
export function applyOverrides(wb: Workbook, params: ParamDef[], ov: Overrides, accurate: AccurateMap | null = null) {
  wb.clearOverrides();
  const byKey = new Map(params.map((p) => [p.key, p]));
  for (const [k, v] of Object.entries(ov.params)) {
    const d = byKey.get(k);
    if (d?.cell && Number.isFinite(v)) wb.setOverride(d.cell.sheet, d.cell.r, d.cell.c, v);
  }
  const sh = wb.sheet(HM);
  if (sh) {
    // peta kode → baris (dari nilai tetap kolom A)
    for (let r = 4; r < sh.rows; r++) {
      const raw = sh.grid[r]?.[HM_COL.code];
      const code = raw && typeof raw.v === "string" ? raw.v : "";
      if (!code) continue;
      const o = ov.resources[code];
      if (o) {
        if (o.locked !== undefined) wb.setOverride(HM, r, HM_COL.lock, o.locked);
        if (o.manual !== undefined && o.manual !== null) wb.setOverride(HM, r, HM_COL.manual, o.manual);
        if (o.ref !== undefined) wb.setOverride(HM, r, HM_COL.ref, o.ref);
        if (o.factor !== undefined && o.factor !== null) wb.setOverride(HM, r, HM_COL.factor, o.factor);
      }
      if (accurate) {
        const refRaw = sh.grid[r]?.[HM_COL.ref];
        const ref = o?.ref !== undefined ? o.ref : refRaw && refRaw.v !== null ? String(refRaw.v) : "";
        const hit = lookupAccurate(accurate, ref);
        if (hit) {
          const fRaw = sh.grid[r]?.[HM_COL.factor];
          const factor = o?.factor ?? (fRaw && typeof fRaw.v === "number" ? fRaw.v : 1);
          wb.setOverride(HM, r, HM_COL.live, hit.price * (factor || 1));
          if (hit.date !== null) wb.setOverride(HM, r, HM_COL.liveDate, hit.date);
          wb.setOverride(HM, r, HM_COL.liveVendor, `${hit.vendor || "—"} (${hit.source})`);
        }
      }
    }
  }
  wb.reset();
}

/* ═════════ snapshot & dampak ═════════ */
export interface Snapshot {
  jobs: JobRow[];
  resources: ResourceRow[];
  params: Record<string, number>;
}

export function snapshot(wb: Workbook, params: ParamDef[]): Snapshot {
  const eff: Record<string, number> = {};
  for (const p of params) {
    if (!p.cell) continue;
    const v = wb.cell(p.cell.sheet, p.cell.r, p.cell.c);
    if (typeof v === "number") eff[p.key] = v;
  }
  return { jobs: readJobs(wb), resources: readResources(wb), params: eff };
}

export interface Mover {
  kode: string;
  pekerjaan: string;
  kategori: string;
  satuan: string;
  from: number;
  to: number;
  pct: number;
}
export interface CategoryImpact {
  kategori: string;
  n: number;
  hppUp: number;
  hppDown: number;
  hppAvg: number | null;
  acuanChanged: number;
  acuanAvg: number | null;
  tinjau: number;
}
export interface Impact {
  total: number;
  hppChanged: number;
  acuanChanged: number;
  minChanged: number;
  tinjauBefore: number;
  tinjauAfter: number;
  categories: CategoryImpact[];
  hppMovers: Mover[];
  acuanMovers: Mover[];
  statusFlips: { kode: string; pekerjaan: string; from: string; to: string }[];
}

const pct = (a: number | null, b: number | null) => (a !== null && b !== null && a !== 0 ? b / a - 1 : null);

export function diffSnapshots(before: Snapshot, after: Snapshot): Impact {
  const bm = new Map(before.jobs.map((j) => [j.kode, j]));
  const cats = new Map<string, { n: number; up: number; down: number; hppSum: number; hppN: number; ac: number; acSum: number; acN: number; tin: number }>();
  const hppMovers: Mover[] = [];
  const acuanMovers: Mover[] = [];
  const flips: Impact["statusFlips"] = [];
  let hppChanged = 0;
  let acuanChanged = 0;
  let minChanged = 0;
  let tinB = 0;
  let tinA = 0;
  for (const a of after.jobs) {
    const b = bm.get(a.kode);
    if (!b) continue;
    const c = cats.get(a.kategori) ?? { n: 0, up: 0, down: 0, hppSum: 0, hppN: 0, ac: 0, acSum: 0, acN: 0, tin: 0 };
    c.n++;
    const hp = pct(b.hpp, a.hpp);
    if (b.hpp !== null && a.hpp !== null && Math.abs(a.hpp - b.hpp) > 0.005) {
      hppChanged++;
      if (a.hpp > b.hpp) c.up++;
      else c.down++;
      if (hp !== null) {
        c.hppSum += hp;
        c.hppN++;
        hppMovers.push({ kode: a.kode, pekerjaan: a.pekerjaan, kategori: a.kategori, satuan: a.satuan, from: b.hpp, to: a.hpp, pct: hp });
      }
    }
    if (b.acuan !== null && a.acuan !== null && Math.abs(a.acuan - b.acuan) > 0.005) {
      acuanChanged++;
      c.ac++;
      const ap = pct(b.acuan, a.acuan);
      if (ap !== null) {
        c.acSum += ap;
        c.acN++;
        acuanMovers.push({ kode: a.kode, pekerjaan: a.pekerjaan, kategori: a.kategori, satuan: a.satuan, from: b.acuan, to: a.acuan, pct: ap });
      }
    }
    if (b.minimum !== null && a.minimum !== null && Math.abs(a.minimum - b.minimum) > 0.005) minChanged++;
    if (b.status.startsWith("TINJAU")) tinB++;
    if (a.status.startsWith("TINJAU")) {
      tinA++;
      c.tin++;
    }
    if (b.status !== a.status && (a.status.startsWith("TINJAU") || b.status.startsWith("TINJAU"))) flips.push({ kode: a.kode, pekerjaan: a.pekerjaan, from: b.status, to: a.status });
    cats.set(a.kategori, c);
  }
  const top = (m: Mover[]) => [...m].sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct)).slice(0, 12);
  return {
    total: after.jobs.length,
    hppChanged,
    acuanChanged,
    minChanged,
    tinjauBefore: tinB,
    tinjauAfter: tinA,
    categories: [...cats.entries()].map(([kategori, c]) => ({ kategori, n: c.n, hppUp: c.up, hppDown: c.down, hppAvg: c.hppN ? c.hppSum / c.hppN : null, acuanChanged: c.ac, acuanAvg: c.acN ? c.acSum / c.acN : null, tinjau: c.tin })),
    hppMovers: top(hppMovers),
    acuanMovers: top(acuanMovers),
    statusFlips: flips.slice(0, 20),
  };
}

export { colIndex };

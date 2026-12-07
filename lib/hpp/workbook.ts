/* Workbook in-memory: sel (rumus + nilai terakhir), named range, override, evaluasi malas.
   Dimuat dari bentuk JSON Google Sheets API (spreadsheets.get, includeGridData). */
import { E, XError, bounds, compile, colLetter, isArr, isErr, isRange, scalar, type Env, type RangeRef, type Value } from "./formula.ts";

export interface RawCell {
  f?: string;
  v: Value;
}

export interface ApiCell {
  userEnteredValue?: { formulaValue?: string; numberValue?: number; stringValue?: string; boolValue?: boolean };
  effectiveValue?: { numberValue?: number; stringValue?: string; boolValue?: boolean; errorValue?: { type?: string } };
}
export interface ApiSheet {
  properties?: { title?: string; sheetId?: number; gridProperties?: { rowCount?: number; columnCount?: number } };
  data?: { startRow?: number; startColumn?: number; rowData?: { values?: ApiCell[] }[] }[];
}
export interface ApiNamedRange {
  name: string;
  range: { sheetId?: number; startRowIndex?: number; endRowIndex?: number; startColumnIndex?: number; endColumnIndex?: number };
}

const ERR_MAP: Record<string, XError> = {
  DIVIDE_BY_ZERO: E.DIV0,
  VALUE: E.VALUE,
  REF: E.REF,
  NAME: E.NAME,
  N_A: E.NA,
  NUM: E.NUM,
};

export function apiValue(c: ApiCell | undefined): Value {
  const ev = c?.effectiveValue;
  if (!ev) {
    const u = c?.userEnteredValue;
    if (!u || u.formulaValue !== undefined) return null;
    if (u.numberValue !== undefined) return u.numberValue;
    if (u.stringValue !== undefined) return u.stringValue;
    if (u.boolValue !== undefined) return u.boolValue;
    return null;
  }
  if (ev.numberValue !== undefined) return ev.numberValue;
  if (ev.stringValue !== undefined) return ev.stringValue;
  if (ev.boolValue !== undefined) return ev.boolValue;
  if (ev.errorValue) return ERR_MAP[ev.errorValue.type ?? ""] ?? new XError("#ERROR!");
  return null;
}

export class Sheet {
  name: string;
  id: number;
  grid: (RawCell | undefined)[][] = [];
  rows = 0;
  cols = 0;
  memo = new Map<number, Value>();
  over = new Map<number, Value>();
  constructor(name: string, id: number) {
    this.name = name;
    this.id = id;
  }
  set(r: number, c: number, cell: RawCell) {
    (this.grid[r] ??= [])[c] = cell;
    if (r + 1 > this.rows) this.rows = r + 1;
    if (c + 1 > this.cols) this.cols = c + 1;
  }
}

const CYCLE = new XError("#CYCLE");
const K = 4096;

export class Workbook implements Env {
  sheets = new Map<string, Sheet>();
  byId = new Map<number, Sheet>();
  names = new Map<string, RangeRef>();
  matchCache = new Map<string, Map<string, number>>();
  frozen = new Map<string, number>(); // fungsi tak didukung → jumlah sel dibekukan
  todayFixed: number | null = null;
  private lookup = new Map<string, Sheet | null>();

  sheet(name: string): Sheet | undefined {
    let s = this.lookup.get(name);
    if (s === undefined) {
      s = this.sheets.get(name.toLowerCase()) ?? null;
      this.lookup.set(name, s);
    }
    return s ?? undefined;
  }

  /* ── ingest ── */
  ingestSheet(api: ApiSheet): Sheet {
    const title = api.properties?.title ?? "";
    const id = api.properties?.sheetId ?? 0;
    let sh = this.sheets.get(title.toLowerCase());
    if (!sh) {
      sh = new Sheet(title, id);
      this.sheets.set(title.toLowerCase(), sh);
      this.byId.set(id, sh);
      this.lookup.clear();
    }
    for (const blk of api.data ?? []) {
      const r0 = blk.startRow ?? 0;
      const c0 = blk.startColumn ?? 0;
      (blk.rowData ?? []).forEach((row, i) => {
        (row.values ?? []).forEach((cell, j) => {
          const f = cell.userEnteredValue?.formulaValue;
          const v = apiValue(cell);
          if (f === undefined && v === null) return;
          sh!.set(r0 + i, c0 + j, f !== undefined ? { f, v } : { v });
        });
      });
    }
    return sh;
  }

  ingestNames(list: ApiNamedRange[], idToName?: Map<number, string>) {
    for (const n of list) {
      const sh = this.byId.get(n.range.sheetId ?? 0) ?? (idToName?.get(n.range.sheetId ?? 0) ? this.sheet(idToName.get(n.range.sheetId ?? 0)!) : undefined);
      const title = sh?.name ?? idToName?.get(n.range.sheetId ?? 0);
      if (!title) continue;
      this.names.set(n.name.toUpperCase(), {
        t: "range",
        sheet: title,
        r0: n.range.startRowIndex ?? 0,
        c0: n.range.startColumnIndex ?? 0,
        r1: n.range.endRowIndex !== undefined ? n.range.endRowIndex - 1 : Infinity,
        c1: n.range.endColumnIndex !== undefined ? n.range.endColumnIndex - 1 : Infinity,
      });
    }
  }

  /* ── Env ── */
  today(): number {
    if (this.todayFixed !== null) return this.todayFixed;
    return Math.floor((Date.now() + 7 * 3600_000) / 86400_000) + 25569;
  }
  name(n: string): RangeRef | undefined {
    return this.names.get(n);
  }
  extent(sheet: string) {
    const s = this.sheet(sheet);
    return { rows: s?.rows ?? 0, cols: s?.cols ?? 0 };
  }

  cell(sheetName: string, r: number, c: number): Value {
    const sh = this.sheet(sheetName);
    if (!sh) return E.REF;
    const key = r * K + c;
    const ov = sh.over.get(key);
    if (ov !== undefined) return ov;
    const raw = sh.grid[r]?.[c];
    if (!raw) return null;
    if (raw.f === undefined) return raw.v;
    const hit = sh.memo.get(key);
    if (hit !== undefined) return hit === CYCLE ? E.REF : hit;
    sh.memo.set(key, CYCLE);
    const comp = compile(raw.f, sh.name);
    let v: Value;
    if (!comp.fn) {
      v = raw.v;
      const k = comp.unsupported ?? "?";
      this.frozen.set(k, (this.frozen.get(k) ?? 0) + 1);
    } else {
      try {
        v = scalar(comp.fn(this), this);
      } catch (err) {
        if (err instanceof RangeError) throw err;
        v = E.VALUE;
      }
    }
    sh.memo.set(key, v);
    return v;
  }

  /* ── override & reset ── */
  setOverride(sheetName: string, r: number, c: number, v: Value) {
    this.sheet(sheetName)?.over.set(r * K + c, v);
  }
  clearOverrides() {
    for (const s of this.sheets.values()) s.over.clear();
  }
  /** Wajib dipanggil setelah mengubah override. */
  reset() {
    for (const s of this.sheets.values()) s.memo.clear();
    this.matchCache.clear();
    this.frozen.clear();
  }

  /* ── pembacaan ── */
  get(sheet: string, a1: string): Value {
    const m = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(a1);
    if (!m) return E.REF;
    let c = 0;
    for (const ch of m[1].toUpperCase()) c = c * 26 + (ch.charCodeAt(0) - 64);
    return this.cell(sheet, Number(m[2]) - 1, c - 1);
  }
  getName(n: string): Value {
    const r = this.names.get(n.toUpperCase());
    return r ? this.cell(r.sheet, r.r0, r.c0) : E.NAME;
  }
  raw(sheet: string, r: number, c: number): RawCell | undefined {
    return this.sheet(sheet)?.grid[r]?.[c];
  }
}

export { colLetter, isArr, isErr, isRange, bounds };

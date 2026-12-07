/* Mesin formula Google Sheets — subset yang dipakai workbook Kalkulator HPP.
   Formula dikompilasi sekali menjadi closure, lalu dievaluasi malas (lazy) per sel.
   Fungsi di luar subset (IMPORTRANGE, REGEX*, ARRAYFORMULA, LET, ...) memunculkan
   Unsupported; sel tersebut dibekukan pada nilai terakhir dari sheet. */

export class XError {
  code: string;
  constructor(code: string) {
    this.code = code;
  }
}
export const E = {
  DIV0: new XError("#DIV/0!"),
  VALUE: new XError("#VALUE!"),
  REF: new XError("#REF!"),
  NAME: new XError("#NAME?"),
  NA: new XError("#N/A"),
  NUM: new XError("#NUM!"),
};

export type Scalar = number | string | boolean | null;
export type Value = Scalar | XError;
export interface RangeRef {
  t: "range";
  sheet: string;
  r0: number;
  c0: number;
  r1: number; // inklusif; Infinity = sampai akhir data
  c1: number;
}
export interface Arr {
  t: "arr";
  rows: Value[][];
}
export type Operand = Value | RangeRef | Arr;

export interface Env {
  cell(sheet: string, r: number, c: number): Value;
  extent(sheet: string): { rows: number; cols: number };
  name(n: string): RangeRef | undefined;
  today(): number;
  matchCache: Map<string, Map<string, number>>;
}

export class Unsupported extends Error {
  fn: string;
  constructor(fn: string) {
    super(`unsupported: ${fn}`);
    this.fn = fn;
  }
}

type Fn = (e: Env) => Operand;
type Thunk = () => Operand;

const isErr = (v: unknown): v is XError => v instanceof XError;
const isRange = (v: Operand): v is RangeRef => typeof v === "object" && v !== null && (v as RangeRef).t === "range";
const isArr = (v: Operand): v is Arr => typeof v === "object" && v !== null && (v as Arr).t === "arr";

/* ───────────── util alamat ───────────── */
export function colIndex(s: string): number {
  let n = 0;
  for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
export function colLetter(n: number): string {
  let s = "";
  n += 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
const CELL_RE = /^\$?([A-Za-z]{1,3})\$?(\d+)$/;
const COL_RE = /^\$?([A-Za-z]{1,3})$/;

export function parseCell(a: string): { r: number; c: number } | null {
  const m = CELL_RE.exec(a);
  return m ? { r: Number(m[2]) - 1, c: colIndex(m[1]) } : null;
}

/* ───────────── koersi ───────────── */
export function bounds(op: Operand, e: Env): { r0: number; c0: number; r1: number; c1: number; sheet: string } | null {
  if (!isRange(op)) return null;
  const ext = e.extent(op.sheet);
  return { sheet: op.sheet, r0: op.r0, c0: op.c0, r1: Math.min(op.r1, ext.rows - 1), c1: Math.min(op.c1, ext.cols - 1) };
}

export function scalar(op: Operand, e: Env): Value {
  if (isRange(op)) {
    if (op.r0 === op.r1 && op.c0 === op.c1) return e.cell(op.sheet, op.r0, op.c0);
    return e.cell(op.sheet, op.r0, op.c0); // irisan implisit disederhanakan: sel kiri-atas
  }
  if (isArr(op)) return op.rows[0]?.[0] ?? null;
  return op;
}

export function toArr(op: Operand, e: Env): Value[][] {
  if (isArr(op)) return op.rows;
  if (isRange(op)) {
    const b = bounds(op, e)!;
    const rows: Value[][] = [];
    for (let r = b.r0; r <= b.r1; r++) {
      const row: Value[] = [];
      for (let c = b.c0; c <= b.c1; c++) row.push(e.cell(b.sheet, r, c));
      rows.push(row);
    }
    return rows;
  }
  return [[op]];
}


function numStr(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toPrecision(15)));
}

export function toNum(v: Value): number | XError {
  if (isErr(v)) return v;
  if (typeof v === "number") return v;
  if (v === null) return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  const s = v.trim();
  if (s === "") return E.VALUE;
  const pct = s.endsWith("%");
  const n = Number(pct ? s.slice(0, -1) : s.replace(/,/g, ""));
  if (Number.isNaN(n)) return E.VALUE;
  return pct ? n / 100 : n;
}
export function toStr(v: Value): string | XError {
  if (isErr(v)) return v;
  if (v === null) return "";
  if (typeof v === "number") return numStr(v);
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return v;
}
function toBool(v: Value): boolean | XError {
  if (isErr(v)) return v;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (v === null) return false;
  const s = v.trim().toUpperCase();
  if (s === "TRUE") return true;
  if (s === "FALSE") return false;
  return E.VALUE;
}

/* ───────────── perbandingan ───────────── */
function typeRank(v: Scalar): number {
  return typeof v === "number" ? 0 : typeof v === "string" ? 1 : 2;
}
export function compare(a: Scalar, b: Scalar): number {
  if (a === null && b === null) return 0;
  if (a === null) a = typeof b === "string" ? "" : typeof b === "boolean" ? false : 0;
  if (b === null) b = typeof a === "string" ? "" : typeof a === "boolean" ? false : 0;
  const ra = typeRank(a);
  const rb = typeRank(b);
  if (ra !== rb) return ra < rb ? -1 : 1;
  if (typeof a === "string" && typeof b === "string") {
    const x = a.toLowerCase();
    const y = b.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }
  if (typeof a === "boolean" && typeof b === "boolean") return a === b ? 0 : a ? 1 : -1;
  // Sheets membandingkan pada 15 digit signifikan (0.10000000000000009 = 0.1)
  const x = Number((a as number).toPrecision(15));
  const y = Number((b as number).toPrecision(15));
  return x < y ? -1 : x > y ? 1 : 0;
}

/* ───────────── operasi biner (dengan dukungan array) ───────────── */
function lift(a: Operand, b: Operand, e: Env, f: (x: Value, y: Value) => Value): Operand {
  const aa = isArr(a) || (isRange(a) && !(a.r0 === a.r1 && a.c0 === a.c1));
  const bb = isArr(b) || (isRange(b) && !(b.r0 === b.r1 && b.c0 === b.c1));
  if (!aa && !bb) return f(scalar(a, e), scalar(b, e));
  const A = aa ? toArr(a, e) : null;
  const B = bb ? toArr(b, e) : null;
  const sa = aa ? null : scalar(a, e);
  const sb = bb ? null : scalar(b, e);
  const rows = Math.max(A ? A.length : 1, B ? B.length : 1);
  const cols = Math.max(A ? A[0].length : 1, B ? B[0].length : 1);
  const out: Value[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: Value[] = [];
    for (let c = 0; c < cols; c++) {
      const xr = A ? A[A.length === 1 ? 0 : r] : undefined;
      const yr = B ? B[B.length === 1 ? 0 : r] : undefined;
      const x: Value = A ? (xr === undefined || xr[A[0].length === 1 ? 0 : c] === undefined ? E.NA : xr[A[0].length === 1 ? 0 : c]) : sa!;
      const y: Value = B ? (yr === undefined || yr[B[0].length === 1 ? 0 : c] === undefined ? E.NA : yr[B[0].length === 1 ? 0 : c]) : sb!;
      row.push(f(x, y));
    }
    out.push(row);
  }
  return { t: "arr", rows: out };
}

function arith(op: string, x: Value, y: Value): Value {
  const a = toNum(x);
  if (isErr(a)) return a;
  const b = toNum(y);
  if (isErr(b)) return b;
  switch (op) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return b === 0 ? E.DIV0 : a / b;
    case "^": {
      const r = Math.pow(a, b);
      return Number.isNaN(r) ? E.NUM : r;
    }
  }
  return E.VALUE;
}
function cmpOp(op: string, x: Value, y: Value): Value {
  if (isErr(x)) return x;
  if (isErr(y)) return y;
  const c = compare(x, y);
  switch (op) {
    case "=": return c === 0;
    case "<>": return c !== 0;
    case "<": return c < 0;
    case ">": return c > 0;
    case "<=": return c <= 0;
    case ">=": return c >= 0;
  }
  return E.VALUE;
}

/* ───────────── pengumpul angka ───────────── */
function* iterValues(op: Operand, e: Env): Generator<{ v: Value; direct: boolean }> {
  if (isRange(op)) {
    const b = bounds(op, e)!;
    for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) yield { v: e.cell(b.sheet, r, c), direct: false };
  } else if (isArr(op)) {
    for (const row of op.rows) for (const v of row) yield { v, direct: false };
  } else yield { v: op, direct: true };
}

function collectNums(args: Thunk[], e: Env): number[] | XError {
  const out: number[] = [];
  for (const a of args) {
    for (const { v, direct } of iterValues(a(), e)) {
      if (isErr(v)) return v;
      if (typeof v === "number") out.push(v);
      else if (direct) {
        if (v === null) continue;
        const n = toNum(v);
        if (isErr(n)) return n;
        out.push(n);
      }
    }
  }
  return out;
}

/* ───────────── kriteria SUMIF/COUNTIF ───────────── */
function wildcardRe(p: string): RegExp {
  let s = "";
  for (let i = 0; i < p.length; i++) {
    const ch = p[i];
    if (ch === "~" && i + 1 < p.length) {
      s += p[++i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    } else if (ch === "*") s += ".*";
    else if (ch === "?") s += ".";
    else s += ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${s}$`, "i");
}
function makeCrit(c: Value): (v: Value) => boolean {
  if (isErr(c)) return () => false;
  if (typeof c === "number") return (v) => typeof v === "number" && v === c;
  if (typeof c === "boolean") return (v) => v === c;
  if (c === null) return (v) => v === null || v === "";
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/s.exec(c)!;
  const op = m[1] ?? "=";
  const rest = m[2];
  const num = rest.trim() !== "" && !Number.isNaN(Number(rest)) ? Number(rest) : null;
  if (num !== null) {
    return (v) => {
      if (typeof v !== "number") return op === "<>" ? true : false;
      switch (op) {
        case "=": return v === num;
        case "<>": return v !== num;
        case "<": return v < num;
        case ">": return v > num;
        case "<=": return v <= num;
        case ">=": return v >= num;
      }
      return false;
    };
  }
  if (op === "=" || op === "<>") {
    const hasW = /[*?~]/.test(rest);
    const re = hasW ? wildcardRe(rest) : null;
    const low = rest.toLowerCase();
    const test = (v: Value) => {
      if (rest === "") return v === null || v === "";
      if (typeof v !== "string") return false;
      return re ? re.test(v) : v.toLowerCase() === low;
    };
    return op === "=" ? test : (v) => !test(v);
  }
  return (v) => {
    if (typeof v !== "string") return false;
    const cmp = compare(v, rest);
    return op === "<" ? cmp < 0 : op === ">" ? cmp > 0 : op === "<=" ? cmp <= 0 : cmp >= 0;
  };
}

/* ───────────── pembulatan ───────────── */
function roundCore(n: number, d: number, mode: "half" | "up" | "down"): number {
  const sign = n < 0 ? -1 : 1;
  const a = Math.abs(n);
  let x: number;
  if (d >= 0) {
    const f = Math.pow(10, d);
    const s = Number((a * f).toPrecision(15));
    x = (mode === "half" ? Math.round(s) : mode === "up" ? Math.ceil(s) : Math.floor(s)) / f;
  } else {
    const f = Math.pow(10, -d);
    const s = Number((a / f).toPrecision(15));
    x = (mode === "half" ? Math.round(s) : mode === "up" ? Math.ceil(s) : Math.floor(s)) * f;
  }
  return sign * x;
}

/* ───────────── MATCH/INDEX ───────────── */
function vec(op: Operand, e: Env): Value[] | null {
  const rows = toArr(op, e);
  if (rows.length === 1) return rows[0];
  if (rows.every((r) => r.length === 1)) return rows.map((r) => r[0]);
  return null;
}
function matchKey(v: Value): string | null {
  if (v === null || isErr(v)) return null;
  if (typeof v === "number") return "n" + v;
  if (typeof v === "boolean") return "b" + v;
  return "s" + v.toLowerCase();
}

/* ───────────── TEXT (minimal) ───────────── */
function textFmt(v: Value, fmt: string): Value {
  if (isErr(v)) return v;
  if (typeof v === "string") return v;
  const n = toNum(v);
  if (isErr(n)) return n;
  if (/[dmy]/i.test(fmt) && !/[#0]/.test(fmt)) {
    const d = new Date((n - 25569) * 86400_000);
    const pad = (k: number, w = 2) => String(k).padStart(w, "0");
    const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return fmt
      .replace(/yyyy/gi, String(d.getUTCFullYear()))
      .replace(/yy/gi, pad(d.getUTCFullYear() % 100))
      .replace(/mmm/gi, MON[d.getUTCMonth()])
      .replace(/mm/gi, pad(d.getUTCMonth() + 1))
      .replace(/dd/gi, pad(d.getUTCDate()));
  }
  const pct = fmt.includes("%");
  const x = pct ? n * 100 : n;
  const dec = /\.(0+)/.exec(fmt)?.[1].length ?? 0;
  const thousands = fmt.includes(",");
  let s = x.toFixed(dec);
  if (thousands) {
    const [i, f] = s.split(".");
    s = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (f ? "." + f : "");
  }
  return pct ? s + "%" : s;
}

/* ───────────── fungsi ───────────── */
type Impl = (a: Thunk[], e: Env) => Operand;
const val = (t: Thunk | undefined, e: Env): Value => (t ? scalar(t(), e) : null);

const FUNCS: Record<string, Impl> = {
  IF: (a, e) => {
    const c = toBool(val(a[0], e));
    if (isErr(c)) return c;
    return c ? (a[1] ? a[1]() : true) : a[2] ? a[2]() : false;
  },
  IFERROR: (a, e) => {
    const x = a[0]();
    const probe = isRange(x) ? scalar(x, e) : x;
    if (isErr(probe)) return a[1] ? a[1]() : "";
    return x;
  },
  AND: (a, e) => {
    // Google Sheets berhenti pada argumen FALSE pertama (short-circuit)
    for (const t of a)
      for (const { v } of iterValues(t(), e)) {
        if (isErr(v)) return v;
        if (v === null || typeof v === "string") continue;
        const b = toBool(v);
        if (isErr(b)) return b;
        if (!b) return false;
      }
    return true;
  },
  OR: (a, e) => {
    for (const t of a)
      for (const { v } of iterValues(t(), e)) {
        if (isErr(v)) return v;
        if (v === null || typeof v === "string") continue;
        const b = toBool(v);
        if (isErr(b)) return b;
        if (b) return true;
      }
    return false;
  },
  NOT: (a, e) => {
    const b = toBool(val(a[0], e));
    return isErr(b) ? b : !b;
  },
  N: (a, e) => {
    const v = val(a[0], e);
    if (isErr(v)) return v;
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    return 0;
  },
  ISNUMBER: (a, e) => typeof val(a[0], e) === "number",
  ISERROR: (a, e) => isErr(val(a[0], e)),
  ISBLANK: (a, e) => val(a[0], e) === null,
  SUM: (a, e) => {
    const n = collectNums(a, e);
    return isErr(n) ? n : n.reduce((s, x) => s + x, 0);
  },
  MAX: (a, e) => {
    const n = collectNums(a, e);
    return isErr(n) ? n : n.length ? Math.max(...n) : 0;
  },
  MIN: (a, e) => {
    const n = collectNums(a, e);
    return isErr(n) ? n : n.length ? Math.min(...n) : 0;
  },
  AVERAGE: (a, e) => {
    const n = collectNums(a, e);
    if (isErr(n)) return n;
    return n.length ? n.reduce((s, x) => s + x, 0) / n.length : E.DIV0;
  },
  COUNT: (a, e) => {
    let k = 0;
    for (const t of a) for (const { v } of iterValues(t(), e)) if (typeof v === "number") k++;
    return k;
  },
  COUNTA: (a, e) => {
    let k = 0;
    for (const t of a) for (const { v } of iterValues(t(), e)) if (v !== null && v !== "") k++;
    return k;
  },
  MEDIAN: (a, e) => {
    const n = collectNums(a, e);
    if (isErr(n)) return n;
    if (!n.length) return E.NUM;
    n.sort((x, y) => x - y);
    const m = n.length >> 1;
    return n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2;
  },
  PERCENTILE: (a, e) => {
    const n = collectNums([a[0]], e);
    const k = toNum(val(a[1], e));
    if (isErr(n)) return n;
    if (isErr(k)) return k;
    if (!n.length || k < 0 || k > 1) return E.NUM;
    n.sort((x, y) => x - y);
    const pos = k * (n.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return n[lo] + (n[hi] - n[lo]) * (pos - lo);
  },
  ABS: (a, e) => {
    const n = toNum(val(a[0], e));
    return isErr(n) ? n : Math.abs(n);
  },
  INT: (a, e) => {
    const n = toNum(val(a[0], e));
    return isErr(n) ? n : Math.floor(n);
  },
  SQRT: (a, e) => {
    const n = toNum(val(a[0], e));
    return isErr(n) ? n : n < 0 ? E.NUM : Math.sqrt(n);
  },
  POWER: (a, e) => arith("^", val(a[0], e), val(a[1], e)),
  MOD: (a, e) => {
    const x = toNum(val(a[0], e));
    const y = toNum(val(a[1], e));
    if (isErr(x)) return x;
    if (isErr(y)) return y;
    return y === 0 ? E.DIV0 : x - y * Math.floor(x / y);
  },
  PI: () => Math.PI,
  TAN: (a, e) => {
    const n = toNum(val(a[0], e));
    return isErr(n) ? n : Math.tan(n);
  },
  RADIANS: (a, e) => {
    const n = toNum(val(a[0], e));
    return isErr(n) ? n : (n * Math.PI) / 180;
  },
  ROUND: (a, e) => rnd(a, e, "half"),
  ROUNDUP: (a, e) => rnd(a, e, "up"),
  ROUNDDOWN: (a, e) => rnd(a, e, "down"),
  CONSTRAIN: (a, e) => {
    const v = toNum(val(a[0], e));
    const lo = toNum(val(a[1], e));
    const hi = toNum(val(a[2], e));
    if (isErr(v)) return v;
    if (isErr(lo)) return lo;
    if (isErr(hi)) return hi;
    return Math.min(Math.max(v, lo), hi);
  },
  TODAY: (_a, e) => e.today(),
  LEFT: (a, e) => {
    const s = toStr(val(a[0], e));
    const n = a[1] ? toNum(val(a[1], e)) : 1;
    if (isErr(s)) return s;
    if (isErr(n)) return n;
    return s.slice(0, Math.max(0, n));
  },
  LOWER: (a, e) => {
    const s = toStr(val(a[0], e));
    return isErr(s) ? s : s.toLowerCase();
  },
  TRIM: (a, e) => {
    const s = toStr(val(a[0], e));
    return isErr(s) ? s : s.trim().replace(/\s+/g, " ");
  },
  TEXT: (a, e) => {
    const f = toStr(val(a[1], e));
    return isErr(f) ? f : textFmt(val(a[0], e), f);
  },
  HYPERLINK: (a, e) => (a[1] ? val(a[1], e) : val(a[0], e)),
  INDEX: (a, e) => {
    const rng = a[0]();
    const r = a[1] ? toNum(val(a[1], e)) : 0;
    const c = a[2] ? toNum(val(a[2], e)) : 0;
    if (isErr(r)) return r;
    if (isErr(c)) return c;
    if (isRange(rng)) {
      const b = bounds(rng, e)!;
      const nr = b.r1 - b.r0 + 1;
      const nc = b.c1 - b.c0 + 1;
      let rr = r;
      let cc = c;
      if (!a[2] && nc === 1) cc = 1;
      else if (!a[2] && nr === 1 && nc > 1) {
        cc = r;
        rr = 1;
      }
      if (rr < 1 || cc < 1 || rr > nr || cc > nc) return E.REF;
      return e.cell(b.sheet, b.r0 + rr - 1, b.c0 + cc - 1);
    }
    const rows = toArr(rng, e);
    let rr = r;
    let cc = c || 1;
    if (!a[2] && rows[0].length === 1) cc = 1;
    if (rr < 1 || cc < 1 || rr > rows.length || cc > rows[0].length) return E.REF;
    return rows[rr - 1][cc - 1];
  },
  MATCH: (a, e) => {
    const key = val(a[0], e);
    const rngOp = a[1]();
    const type = a[2] ? toNum(val(a[2], e)) : 1;
    if (isErr(key)) return key;
    if (isErr(type)) return type;
    if (type === 0) {
      const wild = typeof key === "string" && /[*?~]/.test(key);
      if (!wild && isRange(rngOp)) {
        const b = bounds(rngOp, e)!;
        const ck = `${b.sheet}|${b.r0}|${b.c0}|${b.r1}|${b.c1}`;
        let m = e.matchCache.get(ck);
        if (!m) {
          m = new Map();
          const rows = toArr(rngOp, e);
          const v = rows.length === 1 ? rows[0] : rows.every((r) => r.length === 1) ? rows.map((r) => r[0]) : null;
          if (!v) return E.NA;
          v.forEach((x, i) => {
            const k = matchKey(x);
            if (k !== null && !m!.has(k)) m!.set(k, i + 1);
          });
          e.matchCache.set(ck, m);
        }
        const k = matchKey(key);
        if (k === null) return E.NA;
        const hit = m.get(k);
        return hit === undefined ? E.NA : hit;
      }
    }
    const v = vec(rngOp, e);
    if (!v) return E.NA;
    if (type === 0) {
      const re = typeof key === "string" && /[*?~]/.test(key) ? wildcardRe(key) : null;
      for (let i = 0; i < v.length; i++) {
        const x = v[i];
        if (isErr(x)) continue;
        if (re ? typeof x === "string" && re.test(x) : x !== null && compare(x, key) === 0 && typeof x === typeof key) return i + 1;
      }
      return E.NA;
    }
    let best = -1;
    for (let i = 0; i < v.length; i++) {
      const x = v[i];
      if (x === null || isErr(x) || typeRank(x) !== typeRank(key)) continue;
      const c = compare(x, key);
      if (type > 0 ? c <= 0 : c >= 0) best = i;
      else if (type > 0) break;
    }
    return best < 0 ? E.NA : best + 1;
  },
  SUMPRODUCT: (a, e) => {
    const arrs = a.map((t) => toArr(t(), e));
    const rows = arrs[0].length;
    const cols = arrs[0][0].length;
    for (const m of arrs) if (m.length !== rows || m[0].length !== cols) return E.VALUE;
    let sum = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        let p = 1;
        for (const m of arrs) {
          const v = m[r][c];
          if (isErr(v)) return v;
          p *= typeof v === "number" ? v : 0;
        }
        sum += p;
      }
    return sum;
  },
  SUMIF: (a, e) => {
    const rng = a[0]();
    const crit = makeCrit(val(a[1], e));
    const sumR = a[2] ? a[2]() : rng;
    const A = toArr(rng, e);
    const S = toArr(sumR, e);
    let sum = 0;
    for (let r = 0; r < A.length; r++)
      for (let c = 0; c < A[0].length; c++) {
        if (!crit(A[r][c])) continue;
        const v = S[r]?.[c];
        if (isErr(v)) return v;
        if (typeof v === "number") sum += v;
      }
    return sum;
  },
  SUMIFS: (a, e) => ifs(a, e, "sum"),
  COUNTIFS: (a, e) => ifs(a, e, "count"),
  AVERAGEIFS: (a, e) => ifs(a, e, "avg"),
  COUNTIF: (a, e) => {
    const A = toArr(a[0](), e);
    const crit = makeCrit(val(a[1], e));
    let k = 0;
    for (const row of A) for (const v of row) if (crit(v)) k++;
    return k;
  },
};

function rnd(a: Thunk[], e: Env, mode: "half" | "up" | "down"): Operand {
  const n = toNum(val(a[0], e));
  const d = a[1] ? toNum(val(a[1], e)) : 0;
  if (isErr(n)) return n;
  if (isErr(d)) return d;
  return roundCore(n, Math.trunc(d), mode);
}

function ifs(a: Thunk[], e: Env, kind: "sum" | "count" | "avg"): Operand {
  let target: Value[][] | null = null;
  let i = 0;
  if (kind !== "count") {
    target = toArr(a[0](), e);
    i = 1;
  }
  const tests: { A: Value[][]; f: (v: Value) => boolean }[] = [];
  for (; i + 1 < a.length; i += 2) tests.push({ A: toArr(a[i](), e), f: makeCrit(val(a[i + 1], e)) });
  if (!tests.length) return E.VALUE;
  const rows = tests[0].A.length;
  const cols = tests[0].A[0].length;
  for (const t of tests) if (t.A.length !== rows || t.A[0].length !== cols) return E.VALUE;
  let sum = 0;
  let k = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      let ok = true;
      for (const t of tests)
        if (!t.f(t.A[r][c])) {
          ok = false;
          break;
        }
      if (!ok) continue;
      if (kind === "count") k++;
      else {
        const v = target![r]?.[c];
        if (isErr(v)) return v;
        if (typeof v === "number") {
          sum += v;
          k++;
        }
      }
    }
  if (kind === "count") return k;
  if (kind === "sum") return sum;
  return k ? sum / k : E.DIV0;
}

/* ───────────── parser → closure ───────────── */
const UNSUPPORTED_NAMES = new Set(["IMPORTRANGE", "REGEXMATCH", "REGEXREPLACE", "REGEXEXTRACT", "ARRAYFORMULA", "LET", "FILTER", "SORT", "QUERY", "UNIQUE", "VLOOKUP", "HLOOKUP", "XLOOKUP", "SPLIT", "JOIN", "TRANSPOSE"]);

class Parser {
  s: string;
  p = 0;
  sheet: string;
  constructor(src: string, sheet: string) {
    this.s = src;
    this.sheet = sheet;
  }
  ws() {
    while (this.p < this.s.length && /\s/.test(this.s[this.p])) this.p++;
  }
  peek(): string {
    this.ws();
    return this.s[this.p] ?? "";
  }
  parse(): Fn {
    const f = this.cmp();
    this.ws();
    if (this.p < this.s.length) throw new Unsupported("syntax@" + this.p);
    return f;
  }
  cmp(): Fn {
    let left = this.concat();
    for (;;) {
      this.ws();
      const two = this.s.substr(this.p, 2);
      const one = this.s[this.p];
      let op: string | null = null;
      if (two === "<>" || two === "<=" || two === ">=") op = two;
      else if (one === "=" || one === "<" || one === ">") op = one;
      if (!op) break;
      this.p += op.length;
      const right = this.concat();
      const l = left;
      const o = op;
      left = (e) => lift(l(e), right(e), e, (x, y) => cmpOp(o, x, y));
    }
    return left;
  }
  concat(): Fn {
    let left = this.add();
    while (this.peek() === "&") {
      this.p++;
      const right = this.add();
      const l = left;
      left = (e) =>
        lift(l(e), right(e), e, (x, y) => {
          const a = toStr(x);
          if (isErr(a)) return a;
          const b = toStr(y);
          if (isErr(b)) return b;
          return a + b;
        });
    }
    return left;
  }
  add(): Fn {
    let left = this.mul();
    for (;;) {
      const c = this.peek();
      if (c !== "+" && c !== "-") break;
      this.p++;
      const right = this.mul();
      const l = left;
      left = (e) => lift(l(e), right(e), e, (x, y) => arith(c, x, y));
    }
    return left;
  }
  mul(): Fn {
    let left = this.pow();
    for (;;) {
      const c = this.peek();
      if (c !== "*" && c !== "/") break;
      this.p++;
      const right = this.pow();
      const l = left;
      left = (e) => lift(l(e), right(e), e, (x, y) => arith(c, x, y));
    }
    return left;
  }
  pow(): Fn {
    let left = this.unary();
    while (this.peek() === "^") {
      this.p++;
      const right = this.unary();
      const l = left;
      left = (e) => lift(l(e), right(e), e, (x, y) => arith("^", x, y));
    }
    return left;
  }
  unary(): Fn {
    const c = this.peek();
    if (c === "-") {
      this.p++;
      const f = this.unary();
      return (e) => lift(f(e), 0, e, (x) => arith("-", 0, x));
    }
    if (c === "+") {
      this.p++;
      return this.unary();
    }
    return this.postfix();
  }
  postfix(): Fn {
    let f = this.primary();
    while (this.peek() === "%") {
      this.p++;
      const g = f;
      f = (e) => lift(g(e), 100, e, (x, y) => arith("/", x, y));
    }
    return f;
  }
  primary(): Fn {
    const c = this.peek();
    if (c === "(") {
      this.p++;
      const f = this.cmp();
      if (this.peek() !== ")") throw new Unsupported("paren");
      this.p++;
      return f;
    }
    if (c === '"') return this.str();
    if (c === "{") throw new Unsupported("array-literal");
    if (c === "'") return this.quotedSheet();
    if (/[0-9.]/.test(c)) return this.number();
    if (/[A-Za-z_$]/.test(c)) return this.ident();
    throw new Unsupported("char:" + c);
  }
  number(): Fn {
    const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(this.s.slice(this.p));
    if (!m) throw new Unsupported("number");
    this.p += m[0].length;
    const n = Number(m[0]);
    return () => n;
  }
  str(): Fn {
    this.p++;
    let out = "";
    for (;;) {
      if (this.p >= this.s.length) throw new Unsupported("string");
      const ch = this.s[this.p++];
      if (ch === '"') {
        if (this.s[this.p] === '"') {
          out += '"';
          this.p++;
        } else break;
      } else out += ch;
    }
    return () => out;
  }
  quotedSheet(): Fn {
    this.p++;
    let name = "";
    for (;;) {
      if (this.p >= this.s.length) throw new Unsupported("sheet");
      const ch = this.s[this.p++];
      if (ch === "'") {
        if (this.s[this.p] === "'") {
          name += "'";
          this.p++;
        } else break;
      } else name += ch;
    }
    if (this.s[this.p] !== "!") throw new Unsupported("sheet!");
    this.p++;
    return this.refPart(name);
  }
  readWord(): string {
    const m = /^[A-Za-z0-9_.$]+/.exec(this.s.slice(this.p));
    if (!m) throw new Unsupported("word");
    this.p += m[0].length;
    return m[0];
  }
  ident(): Fn {
    const start = this.p;
    const w = this.readWord();
    if (this.s[this.p] === "(") return this.call(w);
    if (this.s[this.p] === "!") {
      this.p++;
      return this.refPart(w);
    }
    const up = w.toUpperCase();
    if (up === "TRUE") return () => true;
    if (up === "FALSE") return () => false;
    if (CELL_RE.test(w) || (COL_RE.test(w) && this.s[this.p] === ":")) {
      this.p = start;
      return this.refPart(this.sheet);
    }
    return this.nameRef(w);
  }
  nameRef(w: string): Fn {
    const key = w.toUpperCase();
    return (e) => {
      const r = e.name(key);
      if (!r) return E.NAME;
      return r;
    };
  }
  refPart(sheet: string): Fn {
    const a = this.readWord();
    let ref: RangeRef;
    const ca = parseCell(a);
    if (ca) {
      if (this.s[this.p] === ":") {
        this.p++;
        const b = this.readWord();
        const cb = parseCell(b);
        if (cb) ref = { t: "range", sheet, r0: Math.min(ca.r, cb.r), c0: Math.min(ca.c, cb.c), r1: Math.max(ca.r, cb.r), c1: Math.max(ca.c, cb.c) };
        else throw new Unsupported("range");
      } else ref = { t: "range", sheet, r0: ca.r, c0: ca.c, r1: ca.r, c1: ca.c };
    } else {
      const m = COL_RE.exec(a);
      if (m && this.s[this.p] === ":") {
        this.p++;
        const b = this.readWord();
        const mb = COL_RE.exec(b);
        if (!mb) throw new Unsupported("colrange");
        const c0 = colIndex(m[1]);
        const c1 = colIndex(mb[1]);
        ref = { t: "range", sheet, r0: 0, c0: Math.min(c0, c1), r1: Infinity, c1: Math.max(c0, c1) };
      } else throw new Unsupported("ref:" + a);
    }
    const single = ref.r0 === ref.r1 && ref.c0 === ref.c1;
    if (single) return (e) => e.cell(ref.sheet, ref.r0, ref.c0);
    return () => ref;
  }
  call(name: string): Fn {
    const up = name.toUpperCase();
    this.p++; // (
    const args: Fn[] = [];
    if (this.peek() === ")") this.p++;
    else
      for (;;) {
        const c = this.peek();
        if (c === "," || c === ")") args.push(() => null);
        else args.push(this.cmp());
        const d = this.peek();
        this.p++;
        if (d === ")") break;
        if (d !== ",") throw new Unsupported("args");
      }
    if (UNSUPPORTED_NAMES.has(up)) throw new Unsupported(up);
    const impl = FUNCS[up];
    if (!impl) throw new Unsupported(up);
    return (e) => impl(args.map((f) => () => f(e)), e);
  }
}

export interface Compiled {
  fn: Fn | null;
  unsupported?: string;
}
const cache = new Map<string, Compiled>();

export function compile(formula: string, sheet: string): Compiled {
  const key = sheet + "\u0001" + formula;
  const hit = cache.get(key);
  if (hit) return hit;
  let out: Compiled;
  try {
    out = { fn: new Parser(formula.startsWith("=") ? formula.slice(1) : formula, sheet).parse() };
  } catch (err) {
    out = { fn: null, unsupported: err instanceof Unsupported ? err.fn : "error:" + String(err) };
  }
  cache.set(key, out);
  return out;
}
export function clearCompileCache() {
  cache.clear();
}
export { isArr, isRange, isErr };

/* Parser tahan banting untuk nilai Google Sheets (UNFORMATTED_VALUE + SERIAL_NUMBER),
   tetap aman bila sel berisi teks berformat lokal Indonesia / Inggris. */

export type Cell = string | number | boolean | null | undefined;

const MONTHS: Record<string, number> = {
  jan: 0, januari: 0, january: 0,
  feb: 1, februari: 1, february: 1, peb: 1,
  mar: 2, maret: 2, march: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5, june: 5,
  jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, ags: 7, aug: 7, agustus: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oct: 9, oktober: 9, october: 9,
  nov: 10, nopember: 10, november: 10,
  des: 11, dec: 11, desember: 11, december: 11,
};

export function str(v: Cell): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

/** Angka dari sel. "Rp 1.640.978.670" → 1640978670, "19,9" → 19.9, "1,234.5" → 1234.5 */
export function num(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "boolean") return v ? 1 : 0;
  let s = str(v);
  if (!s || s === "-" || s === "–" || s.startsWith("#")) return null;
  const pct = s.endsWith("%");
  s = s.replace(/rp|idr|%|\s|▲|▼|\+/gi, "");
  const neg = /^\(.*\)$/.test(s) || s.startsWith("-") || s.startsWith("−");
  s = s.replace(/[()\-−]/g, "");
  if (!s) return null;
  const dots = (s.match(/\./g) || []).length;
  const commas = (s.match(/,/g) || []).length;
  if (dots && commas) {
    // pemisah desimal = yang terakhir muncul
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (commas) {
    // "19,9" (desimal id) vs "3,939" (ribuan en)
    s = commas === 1 && !/^\d{1,3},\d{3}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if (dots > 1 || /^\d{1,3}\.\d{3}$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  const out = neg ? -n : n;
  return pct ? out / 100 : out;
}

export function int(v: Cell): number {
  return Math.round(num(v) ?? 0);
}

/** Fraksi dari sel persen. Menerima 0.144, "14.4%", "14,4". Nilai > 1.5 tanpa % dianggap persen. */
export function frac(v: Cell): number | null {
  if (typeof v === "string" && v.includes("%")) return num(v);
  const n = num(v);
  if (n === null) return null;
  return Math.abs(n) > 1.5 ? n / 100 : n;
}

/** Persen (19.9) dari sel yang bisa berupa fraksi atau persen. */
export function pctNum(v: Cell): number | null {
  if (typeof v === "string" && v.includes("%")) {
    const n = num(v);
    return n === null ? null : n * 100;
  }
  return num(v);
}

const SHEETS_EPOCH = Date.UTC(1899, 11, 30);

/** Tanggal → "YYYY-MM-DD". Menerima serial Sheets, "03 Des 2024", "30-Jun-25", "10/19/2026", ISO. */
export function date(v: Cell): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") {
    if (v < 20000 || v > 80000) return null;
    return new Date(SHEETS_EPOCH + Math.round(v * 86400000)).toISOString().slice(0, 10);
  }
  const s = str(v);
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[\s\-/.]([A-Za-z]+)[\s\-/.,]*(\d{2,4})/);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase()] ?? MONTHS[m[2].toLowerCase().slice(0, 3)];
    if (mon !== undefined) {
      let y = Number(m[3]);
      if (y < 100) y += 2000;
      return iso(y, mon, Number(m[1]));
    }
  }
  m = s.match(/^([A-Za-z]+)\s+(\d{4})$/); // "Januari 2025"
  if (m) {
    const mon = MONTHS[m[1].toLowerCase()];
    if (mon !== undefined) return iso(Number(m[2]), mon, 1);
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); // M/D/YYYY (locale en sheet)
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    return iso(y, Number(m[1]) - 1, Number(m[2]));
  }
  m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/); // DD-MM-YYYY
  if (m) return iso(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return null;
}

function iso(y: number, mon: number, d: number) {
  const dt = new Date(Date.UTC(y, mon, d));
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString().slice(0, 10);
}

export function bool(v: Cell): boolean {
  if (typeof v === "boolean") return v;
  const s = str(v).toLowerCase();
  return s === "true" || s === "ya" || s === "yes" || s === "1" || s === "✓";
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/^pt[.\s]+/, "pt-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Ubah blok nilai menjadi objek per baris berdasarkan judul kolom.
 *  headerRow = indeks baris judul di dalam `values`. */
export function table(values: Cell[][], headerRow: number): Record<string, Cell>[] {
  const header = (values[headerRow] ?? []).map((h) => normHeader(str(h)));
  const out: Record<string, Cell>[] = [];
  for (let r = headerRow + 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every((c) => c === "" || c === null || c === undefined)) continue;
    const o: Record<string, Cell> = {};
    header.forEach((h, i) => {
      if (h && !(h in o)) o[h] = row[i];
    });
    out.push(o);
  }
  return out;
}

export function normHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/[🔹⚡✍️]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Ambil nilai pertama yang cocok dari beberapa kemungkinan nama kolom. */
export function pick(row: Record<string, Cell>, ...keys: string[]): Cell {
  for (const k of keys) {
    const v = row[normHeader(k)];
    if (v !== undefined && v !== "") return v;
  }
  return undefined;
}

/** Cari indeks baris yang berisi judul tertentu (untuk sheet dengan header tidak di baris 1). */
export function findHeaderRow(values: Cell[][], mustContain: string, maxScan = 30): number {
  const needle = normHeader(mustContain);
  for (let r = 0; r < Math.min(values.length, maxScan); r++) {
    if ((values[r] ?? []).some((c) => normHeader(str(c)) === needle)) return r;
  }
  return -1;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export function addMonths(isoDate: string, months: number): string {
  const d = new Date(isoDate + "T00:00:00Z");
  const whole = Math.trunc(months);
  const frac = months - whole;
  d.setUTCMonth(d.getUTCMonth() + whole);
  d.setUTCDate(d.getUTCDate() + Math.round(frac * 30.44));
  return d.toISOString().slice(0, 10);
}

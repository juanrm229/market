import "server-only";
import { JWT } from "google-auth-library";
import type { SourceKey } from "./types";
import type { Cell } from "./parse";
import type { ApiNamedRange, ApiSheet } from "./hpp/workbook.ts";

/* Registry 4 spreadsheet. ID diambil dari env agar tidak ter-commit ke repo publik. */
export const SOURCES: Record<
  SourceKey,
  { name: string; short: string; role: string; env: string; sheets: string[]; color: string }
> = {
  hpp: {
    name: "Kalkulator HPP — Rincian Pekerjaan",
    short: "Kalkulator HPP",
    role: "Master HPP, harga jual acuan, register harga pasar & periode terbit",
    env: "SHEET_HPP_ID",
    sheets: ["DATABASE HPP", "HARGA GALANGAN KALTIM", "TERBIT_REGISTER"],
    color: "var(--c-hpp)",
  },
  staff: {
    name: "MNB — Staff Workspace",
    short: "Staff Workspace",
    role: "Harga terbit, model estimasi volume (W3), arsip estimasi",
    env: "SHEET_STAFF_ID",
    sheets: ["DB_HARGA", "W3 DATA WORKLOAD", "ARSIP ESTIMASI"],
    color: "var(--c-staff)",
  },
  accurate: {
    name: "Accurate Live — Harga Material",
    short: "Accurate Live",
    role: "Harga beli material dari faktur Accurate, riwayat, stok gudang",
    env: "SHEET_ACCURATE_ID",
    sheets: ["HARGA AKTUAL", "RIWAYAT HARGA", "STOK GUDANG"],
    color: "var(--c-accurate)",
  },
  scoring: {
    name: "Smart Client Scoring",
    short: "Client Scoring",
    role: "Data project, skor & level client, segmen RFM, pipeline docking",
    env: "SHEET_SCORING_ID",
    sheets: ["DATA PROJECT", "CLIENT SCORING"],
    color: "var(--c-scoring)",
  },
  panel: {
    name: "MNB Control Panel",
    short: "Control Panel",
    role: "Pengguna & level, matriks akses, persetujuan harga, log aktivitas",
    env: "SHEET_PANEL_ID",
    sheets: ["PENGGUNA", "AKSES", "PERSETUJUAN", "LOG AKTIVITAS"],
    color: "var(--s5)",
  },
};

export function sheetId(key: SourceKey): string | undefined {
  const v = process.env[SOURCES[key].env];
  return v && v.trim() ? v.trim() : undefined;
}

export function sheetUrl(key: SourceKey, gid?: number): string | undefined {
  const id = sheetId(key);
  if (!id) return undefined;
  return `https://docs.google.com/spreadsheets/d/${id}/edit${gid !== undefined ? `#gid=${gid}` : ""}`;
}

let client: JWT | null | undefined;
function auth(): JWT | null {
  if (client !== undefined) return client;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  client =
    email && key
      ? new JWT({ email, key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] })
      : null;
  return client;
}

export function isLive(key: SourceKey): boolean {
  return !!auth() && !!sheetId(key);
}

export function writeEnabled(): boolean {
  return process.env.SHEETS_WRITE_ENABLED === "true";
}

const API = "https://sheets.googleapis.com/v4/spreadsheets";

/** Baca beberapa range sekaligus (1 request). Nilai mentah: angka tetap angka, tanggal = serial. */
export async function batchGet(key: SourceKey, ranges: string[]): Promise<Cell[][][]> {
  const c = auth();
  const id = sheetId(key);
  if (!c || !id) throw new Error(`Sumber ${key} belum dikonfigurasi`);
  const qs = new URLSearchParams({
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
    majorDimension: "ROWS",
  });
  for (const r of ranges) qs.append("ranges", r);
  const res = await c.request<{ valueRanges: { values?: Cell[][] }[] }>({
    url: `${API}/${id}/values:batchGet?${qs}`,
    timeout: 25_000,
  });
  return res.data.valueRanges.map((v) => v.values ?? []);
}

/** Timpa nilai pada range tertentu (dipakai untuk memperbarui satu baris). */
export async function updateValues(key: SourceKey, range: string, rows: Cell[][]) {
  const c = auth();
  const id = sheetId(key);
  if (!c || !id) throw new Error(`Sumber ${key} belum dikonfigurasi`);
  const qs = new URLSearchParams({ valueInputOption: "USER_ENTERED" });
  await c.request({ url: `${API}/${id}/values/${encodeURIComponent(range)}?${qs}`, method: "PUT", data: { values: rows } });
}

/** Tambah baris di bawah tabel. USER_ENTERED agar tanggal/angka dikenali seperti diketik manual. */
export async function appendRows(key: SourceKey, range: string, rows: Cell[][]) {
  const c = auth();
  const id = sheetId(key);
  if (!c || !id) throw new Error(`Sumber ${key} belum dikonfigurasi`);
  if (key !== "panel" && !writeEnabled()) throw new Error("Penulisan ke spreadsheet dinonaktifkan (SHEETS_WRITE_ENABLED=false)");
  const qs = new URLSearchParams({ valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS" });
  const res = await c.request<{ updates?: { updatedRange?: string; updatedRows?: number } }>({
    url: `${API}/${id}/values/${encodeURIComponent(range)}:append?${qs}`,
    method: "POST",
    data: { values: rows },
  });
  return res.data.updates;
}

/** Metadata workbook: daftar sheet + named range (ringan). */
export async function sheetsMeta(key: SourceKey) {
  const c = auth();
  const id = sheetId(key);
  if (!c || !id) throw new Error(`Sumber ${key} belum dikonfigurasi`);
  const qs = new URLSearchParams({ fields: "sheets.properties(sheetId,title,gridProperties(rowCount,columnCount)),namedRanges" });
  const res = await c.request<{
    sheets: { properties: { sheetId: number; title: string; gridProperties?: { rowCount: number; columnCount: number } } }[];
    namedRanges?: ApiNamedRange[];
  }>({ url: `${API}/${id}?${qs}`, timeout: 60_000 });
  return res.data;
}

/** Grid sel (rumus + nilai hasil) untuk satu range / satu sheet utuh. */
export async function sheetsGrid(key: SourceKey, range: string): Promise<ApiSheet[]> {
  const c = auth();
  const id = sheetId(key);
  if (!c || !id) throw new Error(`Sumber ${key} belum dikonfigurasi`);
  const qs = new URLSearchParams({
    includeGridData: "true",
    fields: "sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue(formulaValue),effectiveValue))))",
  });
  qs.append("ranges", range);
  const res = await c.request<{ sheets: ApiSheet[] }>({ url: `${API}/${id}?${qs}`, timeout: 120_000 });
  return res.data.sheets ?? [];
}

/** Kosongkan isi range (header baris 1 tetap bila range dimulai dari baris 2). */
export async function clearValues(key: SourceKey, range: string) {
  const c = auth();
  const id = sheetId(key);
  if (!c || !id) throw new Error(`Sumber ${key} belum dikonfigurasi`);
  await c.request({ url: `${API}/${id}/values/${encodeURIComponent(range)}:clear`, method: "POST", data: {} });
}

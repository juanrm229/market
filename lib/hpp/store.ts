import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { appendRows, batchGet, clearValues, isLive, updateValues } from "../google";
import { num, str, type Cell } from "../parse";
import { stamp } from "../panel";

/* ═════════ tipe ═════════ */
export interface ParamOverrideRow {
  key: string;
  value: number;
  label: string;
  unit: string;
  by: string;
  at: string;
  reason: string;
}
export interface ResourceOverrideRow {
  code: string;
  mode: "AUTO" | "MANUAL" | "";
  manual: number | null;
  factor: number | null;
  ref: string | null;
  by: string;
  at: string;
  reason: string;
}
export interface Period {
  id: string;
  mulai: string;
  selesai: string;
  status: "BERLAKU" | "BERAKHIR" | "DITARIK" | string;
  disetujui: string;
  jumlah: number;
  diterbitkan: string;
  oleh: string;
  catatan: string;
  markup: number;
}
export interface PublishedRow {
  periode: string;
  kode: string;
  kategori: string;
  pekerjaan: string;
  spesifikasi: string;
  satuan: string;
  minimum: number;
  acuan: number;
}
export interface AccurateRow {
  ref: string;
  nama: string;
  satuan: string;
  harga: number;
  tgl: number | null;
  vendor: string;
  sumber: string;
  diperbarui: string;
}
export interface LogRow {
  waktu: string;
  oleh: string;
  level: string;
  nama: string;
  dari: string;
  ke: string;
  alasan: string;
  batch: string;
}
export interface ArchiveRow {
  waktu: string;
  oleh: string;
  kapal: string;
  owner: string;
  jenis: string;
  L: number;
  B: number;
  D: number;
  bottom: number;
  topside: number;
  hari: number;
  replating: number;
  acuan: number;
  minimum: number;
  hpp: number | null;
}

export interface StoreData {
  mode: "live" | "demo" | "error";
  error?: string;
  params: ParamOverrideRow[];
  resources: ResourceOverrideRow[];
  periods: Period[];
  accurate: AccurateRow[];
}

/* ═════════ memori demo ═════════ */
interface Mem {
  params: ParamOverrideRow[];
  resources: ResourceOverrideRow[];
  periods: Period[];
  published: PublishedRow[];
  accurate: AccurateRow[];
  log: LogRow[];
  archive: ArchiveRow[];
}
const g = globalThis as unknown as { __hppStore?: Mem };
const mem = (): Mem => (g.__hppStore ??= { params: [], resources: [], periods: [], published: [], accurate: [], log: [], archive: [] });
const live = () => isLive("panel");
const txt = (s: string) => `'${s}`;

/* ═════════ baca ═════════ */
async function readLive(): Promise<Omit<StoreData, "mode" | "error">> {
  const [p, r, per, acc] = await batchGet("panel", ["'PARAMETER'!A2:G", "'RESOURCE'!A2:H", "'PERIODE'!A2:J", "'ACCURATE'!A2:H"]);
  return {
    params: p
      .map((x): ParamOverrideRow | null => {
        const key = str(x[0]);
        const value = num(x[1]);
        return key && value !== null ? { key, value, label: str(x[2]), unit: str(x[3]), by: str(x[4]), at: str(x[5]), reason: str(x[6]) } : null;
      })
      .filter((x): x is ParamOverrideRow => !!x),
    resources: r
      .map((x): ResourceOverrideRow | null => {
        const code = str(x[0]);
        if (!code) return null;
        const mode = str(x[1]).toUpperCase();
        return {
          code,
          mode: mode === "AUTO" || mode === "MANUAL" ? mode : "",
          manual: num(x[2]),
          factor: num(x[3]),
          ref: str(x[4]) || null,
          by: str(x[5]),
          at: str(x[6]),
          reason: str(x[7]),
        };
      })
      .filter((x): x is ResourceOverrideRow => !!x),
    periods: per
      .map((x): Period | null => {
        const id = str(x[0]);
        return id
          ? { id, mulai: str(x[1]), selesai: str(x[2]), status: str(x[3]).toUpperCase(), disetujui: str(x[4]), jumlah: num(x[5]) ?? 0, diterbitkan: str(x[6]), oleh: str(x[7]), catatan: str(x[8]), markup: num(x[9]) ?? 0.15 }
          : null;
      })
      .filter((x): x is Period => !!x),
    accurate: acc
      .map((x): AccurateRow | null => {
        const ref = str(x[0]);
        const harga = num(x[3]);
        return ref && harga !== null ? { ref, nama: str(x[1]), satuan: str(x[2]), harga, tgl: num(x[4]), vendor: str(x[5]), sumber: str(x[6]), diperbarui: str(x[7]) } : null;
      })
      .filter((x): x is AccurateRow => !!x),
  };
}

export async function getStoreData(): Promise<StoreData> {
  if (!live()) {
    const m = mem();
    return { mode: "demo", params: [...m.params], resources: [...m.resources], periods: [...m.periods], accurate: [...m.accurate] };
  }
  return getStoreDataCached();
}

async function getStoreDataCached(): Promise<StoreData> {
  "use cache";
  cacheLife("panel");
  cacheTag("store");
  try {
    return { mode: "live", ...(await readLive()) };
  } catch (e) {
    console.error("[hpp:store]", e);
    return { mode: "error", error: e instanceof Error ? e.message : String(e), params: [], resources: [], periods: [], accurate: [] };
  }
}

export async function getPublished(periodId: string): Promise<PublishedRow[]> {
  if (!live()) {
    const m = mem();
    return m.published.filter((r) => r.periode === periodId);
  }
  return getPublishedCached(periodId);
}

async function getPublishedCached(periodId: string): Promise<PublishedRow[]> {
  "use cache";
  cacheLife("panel");
  cacheTag("store");
  const [rows] = await batchGet("panel", ["'HARGA TERBIT'!A2:H"]);
  return rows
    .filter((x) => str(x[0]) === periodId)
    .map((x) => ({ periode: periodId, kode: str(x[1]), kategori: str(x[2]), pekerjaan: str(x[3]), spesifikasi: str(x[4]), satuan: str(x[5]), minimum: num(x[6]) ?? 0, acuan: num(x[7]) ?? 0 }));
}

export async function getParamLog(limit = 120): Promise<LogRow[]> {
  if (!live()) {
    const m = mem();
    return [...m.log].reverse().slice(0, limit);
  }
  return getParamLogCached(limit);
}

async function getParamLogCached(limit = 120): Promise<LogRow[]> {
  "use cache";
  cacheLife("panel");
  cacheTag("store");
  const [rows] = await batchGet("panel", ["'PARAMETER LOG'!A2:H"]);
  return rows
    .filter((x) => str(x[0]))
    .map((x) => ({ waktu: str(x[0]), oleh: str(x[1]), level: str(x[2]), nama: str(x[3]), dari: str(x[4]), ke: str(x[5]), alasan: str(x[6]), batch: str(x[7]) }))
    .reverse()
    .slice(0, limit);
}

export async function getArchive(limit = 300): Promise<ArchiveRow[]> {
  if (!live()) {
    const m = mem();
    return [...m.archive].reverse().slice(0, limit);
  }
  return getArchiveCached(limit);
}

async function getArchiveCached(limit = 300): Promise<ArchiveRow[]> {
  "use cache";
  cacheLife("panel");
  cacheTag("store");
  const [rows] = await batchGet("panel", ["'ARSIP ESTIMASI'!A2:O"]);
  return rows
    .filter((x) => str(x[0]))
    .map((x) => ({
      waktu: str(x[0]), oleh: str(x[1]), kapal: str(x[2]), owner: str(x[3]), jenis: str(x[4]), L: num(x[5]) ?? 0, B: num(x[6]) ?? 0, D: num(x[7]) ?? 0,
      bottom: num(x[8]) ?? 0, topside: num(x[9]) ?? 0, hari: num(x[10]) ?? 0, replating: num(x[11]) ?? 0, acuan: num(x[12]) ?? 0, minimum: num(x[13]) ?? 0, hpp: num(x[14]),
    }))
    .reverse()
    .slice(0, limit);
}

/* ═════════ tulis ═════════ */
async function rewrite(tab: string, cols: string, rows: Cell[][], prevCount: number) {
  if (rows.length) await updateValues("panel", `'${tab}'!A2:${cols}${rows.length + 1}`, rows);
  if (prevCount > rows.length) await clearValues("panel", `'${tab}'!A${rows.length + 2}:${cols}${prevCount + 1}`);
}

export async function appendLog(rows: LogRow[]) {
  if (!rows.length) return;
  if (!live()) {
    mem().log.push(...rows);
    return;
  }
  await appendRows("panel", "'PARAMETER LOG'!A1:H", rows.map((r) => [txt(r.waktu), r.oleh, r.level, r.nama, r.dari, r.ke, r.alasan, r.batch]));
}

export interface ParamChange {
  key: string;
  label: string;
  unit: string;
  from: string;
  /** null = kembalikan ke nilai Kalkulator HPP */
  to: number | null;
  toText: string;
}

export async function saveParamChanges(changes: ParamChange[], by: string, level: string, reason: string) {
  const at = stamp();
  const batch = `B${at.replace(/\D/g, "").slice(2)}`;
  const cur = (await readOverridesFresh()).params;
  const map = new Map(cur.map((p) => [p.key, p]));
  for (const c of changes) {
    if (c.to === null) map.delete(c.key);
    else map.set(c.key, { key: c.key, value: c.to, label: c.label, unit: c.unit, by, at, reason });
  }
  const rows = [...map.values()];
  if (!live()) {
    mem().params = rows;
  } else {
    await rewrite("PARAMETER", "G", rows.map((r) => [r.key, r.value, r.label, r.unit, r.by, txt(r.at), r.reason]), cur.length);
  }
  await appendLog(changes.map((c) => ({ waktu: at, oleh: by, level, nama: c.key, dari: c.from, ke: c.to === null ? "(nilai Kalkulator)" : c.toText, alasan: reason, batch })));
  return batch;
}

async function readOverridesFresh(): Promise<{ params: ParamOverrideRow[]; resources: ResourceOverrideRow[] }> {
  if (!live()) return { params: [...mem().params], resources: [...mem().resources] };
  const d = await readLive();
  return { params: d.params, resources: d.resources };
}

export interface ResourcePatch {
  mode?: "AUTO" | "MANUAL" | "" | null;
  manual?: number | null;
  factor?: number | null;
  ref?: string | null;
}

export async function saveResourceOverride(code: string, patch: ResourcePatch, by: string, level: string, reason: string, describe: { from: string; to: string }) {
  const at = stamp();
  const cur = (await readOverridesFresh()).resources;
  const map = new Map(cur.map((r) => [r.code, r]));
  const prev = map.get(code) ?? { code, mode: "" as const, manual: null, factor: null, ref: null, by, at, reason };
  const next: ResourceOverrideRow = {
    ...prev,
    mode: patch.mode === undefined ? prev.mode : (patch.mode ?? ""),
    manual: patch.manual === undefined ? prev.manual : patch.manual,
    factor: patch.factor === undefined ? prev.factor : patch.factor,
    ref: patch.ref === undefined ? prev.ref : patch.ref,
    by,
    at,
    reason,
  };
  if (next.mode === "" && next.manual === null && next.factor === null && next.ref === null) map.delete(code);
  else map.set(code, next);
  const rows = [...map.values()];
  if (!live()) mem().resources = rows;
  else await rewrite("RESOURCE", "H", rows.map((r) => [r.code, r.mode, r.manual ?? "", r.factor ?? "", r.ref ?? "", r.by, txt(r.at), r.reason]), cur.length);
  await appendLog([{ waktu: at, oleh: by, level, nama: `RESOURCE ${code}`, dari: describe.from, ke: describe.to, alasan: reason, batch: "" }]);
}

export async function saveAccurate(rows: AccurateRow[]) {
  const prev = live() ? (await readLive()).accurate.length : mem().accurate.length;
  if (!live()) {
    mem().accurate = rows;
    return;
  }
  await rewrite("ACCURATE", "H", rows.map((r) => [r.ref, r.nama, r.satuan, r.harga, r.tgl ?? "", r.vendor, r.sumber, txt(r.diperbarui)]), prev);
}

export async function publishPeriod(meta: Omit<Period, "status" | "selesai" | "jumlah" | "diterbitkan">, rows: Omit<PublishedRow, "periode">[]) {
  const at = stamp();
  const periods = live() ? (await readLive()).periods : [...mem().periods];
  if (periods.some((p) => p.id.toLowerCase() === meta.id.toLowerCase())) throw new Error(`ID periode ${meta.id} sudah dipakai`);
  const dayBefore = new Date(Date.parse(meta.mulai + "T00:00:00Z") - 86400_000).toISOString().slice(0, 10);
  const updated = periods.map((p) => (p.status === "BERLAKU" ? { ...p, status: "BERAKHIR", selesai: p.selesai && p.selesai !== "masih berlaku" ? p.selesai : dayBefore } : p));
  const next: Period = { ...meta, status: "BERLAKU", selesai: "masih berlaku", jumlah: rows.length, diterbitkan: at };
  const all = [...updated, next];
  const pubRows: PublishedRow[] = rows.map((r) => ({ ...r, periode: meta.id }));
  if (!live()) {
    const m = mem();
    m.periods = all;
    m.published.push(...pubRows);
    return next;
  }
  // tulis harga dulu; periode terakhir → bila gagal di tengah, periode lama tetap berlaku
  const chunk = 1500;
  for (let i = 0; i < pubRows.length; i += chunk) {
    await appendRows("panel", "'HARGA TERBIT'!A1:H", pubRows.slice(i, i + chunk).map((r) => [r.periode, r.kode, r.kategori, r.pekerjaan, r.spesifikasi, r.satuan, r.minimum, r.acuan]));
  }
  await rewrite("PERIODE", "J", all.map((p) => [p.id, txt(p.mulai), txt(p.selesai), p.status, p.disetujui, p.jumlah, txt(p.diterbitkan), p.oleh, p.catatan, p.markup]), periods.length);
  return next;
}

export async function setPeriodStatus(id: string, status: "DITARIK" | "BERAKHIR") {
  const periods = live() ? (await readLive()).periods : [...mem().periods];
  const all = periods.map((p) => (p.id === id ? { ...p, status } : p));
  if (!live()) mem().periods = all;
  else await rewrite("PERIODE", "J", all.map((p) => [p.id, txt(p.mulai), txt(p.selesai), p.status, p.disetujui, p.jumlah, txt(p.diterbitkan), p.oleh, p.catatan, p.markup]), periods.length);
}

export async function saveArchive(r: ArchiveRow) {
  if (!live()) {
    mem().archive.push(r);
    return;
  }
  await appendRows("panel", "'ARSIP ESTIMASI'!A1:O", [[txt(r.waktu), r.oleh, r.kapal, r.owner, r.jenis, r.L, r.B, r.D, r.bottom, r.topside, r.hari, r.replating, Math.round(r.acuan), Math.round(r.minimum), r.hpp === null ? "" : Math.round(r.hpp)]]);
}

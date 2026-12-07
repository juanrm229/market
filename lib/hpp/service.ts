import "server-only";
import { accurateConfig, fetchLatestPrices } from "../accurate";
import { stamp } from "../panel";
import { compute, detailOf, getEngine, impactOf, type EngineState } from "./engine";
import {
  EMPTY_OVERRIDES, serialToIso, type AccurateMap, type DetailLine, type Impact, type JobRow, type Overrides, type ParamDef, type ResourceRow, type Snapshot,
} from "./model";
import {
  getParamLog, getPublished, getStoreData, publishPeriod, saveAccurate, saveParamChanges, saveResourceOverride,
  type AccurateRow, type Period, type PublishedRow, type ResourcePatch, type StoreData,
} from "./store";

/* ═════════ konteks ═════════ */
export function overridesFrom(store: StoreData): Overrides {
  const params = Object.fromEntries(store.params.map((p) => [p.key, p.value]));
  const resources: Overrides["resources"] = {};
  for (const r of store.resources) {
    resources[r.code] = {
      ...(r.mode === "MANUAL" ? { locked: true } : r.mode === "AUTO" ? { locked: false } : {}),
      ...(r.manual !== null ? { manual: r.manual } : {}),
      ...(r.factor !== null ? { factor: r.factor } : {}),
      ...(r.ref !== null ? { ref: r.ref } : {}),
    };
  }
  return { params, resources };
}
export function accurateMapFrom(rows: AccurateRow[]): AccurateMap | null {
  if (!rows.length) return null;
  const m: AccurateMap = {};
  for (const r of rows) m[r.ref.trim().toLowerCase()] = { price: r.harga, date: r.tgl, vendor: r.vendor, source: r.sumber || "Accurate API", name: r.nama, unit: r.satuan };
  return m;
}

export interface Ctx {
  engine: EngineState;
  store: StoreData;
  ov: Overrides;
  accurate: AccurateMap | null;
  stamp: string;
  snap: Snapshot;
}

export async function getCtx(): Promise<Ctx> {
  const [engine, store] = await Promise.all([getEngine(), getStoreData()]);
  const ov = overridesFrom(store);
  const accurate = accurateMapFrom(store.accurate);
  const st = `${engine.loadedAt}|${store.accurate.map((a) => a.diperbarui).sort().pop() ?? ""}`;
  const snap = compute(engine, ov, accurate, st);
  return { engine, store, ov, accurate, stamp: st, snap };
}

/** Snapshot dasar: tanpa override sama sekali (nilai asli Kalkulator HPP, tanpa harga Accurate API). */
export function baseSnapshot(c: Ctx): Snapshot {
  return compute(c.engine, EMPTY_OVERRIDES, null, `${c.engine.loadedAt}|base`);
}

/* ═════════ parameter ═════════ */
export interface ParamView extends ParamDef {
  value: number; // nilai efektif (setelah override)
  overridden: boolean;
  by?: string;
  at?: string;
  reason?: string;
}
export function paramViews(c: Ctx): ParamView[] {
  const byKey = new Map(c.store.params.map((p) => [p.key, p]));
  return c.engine.params.map((p) => {
    const o = byKey.get(p.key);
    const value = o ? o.value : p.base;
    return { ...p, value, overridden: !!o && Math.abs(o.value - p.base) > 1e-12, by: o?.by, at: o?.at, reason: o?.reason };
  });
}
export function effective(c: Ctx, key: string): number {
  const p = c.engine.params.find((x) => x.key === key);
  const o = c.store.params.find((x) => x.key === key);
  return o ? o.value : (p?.base ?? 0);
}

export function scenarioFrom(c: Ctx, edits: Record<string, number | null>): Overrides {
  const params = { ...c.ov.params };
  const byKey = new Map(c.engine.params.map((p) => [p.key, p]));
  for (const [k, v] of Object.entries(edits)) {
    const d = byKey.get(k);
    if (!d) continue;
    if (v === null || Math.abs(v - d.base) < 1e-12) delete params[k];
    else params[k] = v;
  }
  return { params, resources: c.ov.resources };
}

export function previewImpact(c: Ctx, scenario: Overrides): Impact {
  return impactOf(c.engine, c.ov, scenario, c.accurate, c.stamp).impact;
}

export async function applyParams(c: Ctx, edits: Record<string, number | null>, by: string, level: string, reason: string) {
  const byKey = new Map(c.engine.params.map((p) => [p.key, p]));
  const fmtV = (p: ParamDef, v: number) => (p.kind === "percent" ? `${+(v * 100).toFixed(4)}%` : p.kind === "date" ? (serialToIso(v) ?? String(v)) : String(+v.toFixed(6)));
  const changes = Object.entries(edits)
    .map(([key, to]) => {
      const p = byKey.get(key);
      if (!p) return null;
      const cur = c.store.params.find((x) => x.key === key)?.value ?? p.base;
      const target = to === null || Math.abs(to - p.base) < 1e-12 ? null : to;
      if ((target === null && cur === p.base) || target === cur) return null;
      return { key, label: p.label, unit: p.unit, from: fmtV(p, cur), to: target, toText: fmtV(p, to ?? p.base) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  if (!changes.length) return { batch: "", n: 0 };
  const batch = await saveParamChanges(changes, by, level, reason);
  return { batch, n: changes.length };
}

/* ═════════ consumable ═════════ */
export interface ResourceView extends ResourceRow {
  override: { mode: string; manual: number | null; factor: number | null; ref: string | null; by: string; at: string; reason: string } | null;
  accurate: { price: number; date: number | null; vendor: string; source: string; name?: string; unit?: string } | null;
  sheetRef: string;
}
export function resourceViews(c: Ctx): ResourceView[] {
  const base = baseSnapshot(c);
  const sheetRef = new Map(base.resources.map((r) => [r.code, r.ref]));
  const ovBy = new Map(c.store.resources.map((r) => [r.code, r]));
  return c.snap.resources.map((r) => {
    const o = ovBy.get(r.code);
    const hit = c.accurate?.[r.ref.trim().toLowerCase()];
    return {
      ...r,
      override: o ? { mode: o.mode, manual: o.manual, factor: o.factor, ref: o.ref, by: o.by, at: o.at, reason: o.reason } : null,
      accurate: hit ? { price: hit.price, date: hit.date, vendor: hit.vendor, source: hit.source, name: hit.name, unit: hit.unit } : null,
      sheetRef: sheetRef.get(r.code) ?? "",
    };
  });
}

export async function changeResource(c: Ctx, code: string, patch: ResourcePatch, by: string, level: string, reason: string) {
  const r = c.snap.resources.find((x) => x.code === code);
  if (!r) throw new Error("Consumable tidak ditemukan");
  const desc = (x: ResourceRow) => `${x.state}${x.used !== null ? ` · Rp ${Math.round(x.used).toLocaleString("id-ID")}` : ""}${x.locked ? " (dikunci)" : ""}`;
  const to = [patch.mode !== undefined ? `mode ${patch.mode || "bawaan"}` : "", patch.manual !== undefined ? `manual ${patch.manual ?? "—"}` : "", patch.ref !== undefined ? `ref ${patch.ref ?? "bawaan"}` : "", patch.factor !== undefined ? `faktor ${patch.factor ?? "bawaan"}` : ""].filter(Boolean).join(", ");
  await saveResourceOverride(code, patch, by, level, reason, { from: desc(r), to });
}

/* ═════════ rincian pekerjaan ═════════ */
export function jobDetail(c: Ctx, kode: string): { job: JobRow | undefined; lines: DetailLine[]; base: JobRow | undefined } {
  const lines = detailOf(c.engine, c.ov, c.accurate, c.stamp, kode);
  return { job: c.snap.jobs.find((j) => j.kode === kode), lines, base: baseSnapshot(c).jobs.find((j) => j.kode === kode) };
}

/* ═════════ harga terbit ═════════ */
export interface PublishedState {
  periods: Period[];
  active: Period | null;
  rows: PublishedRow[];
}
export async function getPublishedState(c: Ctx): Promise<PublishedState> {
  let periods = c.store.periods;
  if (!periods.length && c.store.mode === "demo") {
    // mode demo: periode awal dari harga dasar agar Staff langsung bisa memakai (sekali, aman dari panggilan paralel)
    const slot = globalThis as unknown as { __hppSeed?: Promise<void> };
    slot.__hppSeed ??= (async () => {
      const base = baseSnapshot(c);
      await publishPeriod(
        { id: "DH-2026-12 Rev.00", mulai: "2026-12-01", disetujui: "Lead Marketing (demo)", oleh: "sistem", catatan: "Periode awal data demo", markup: 0.15 },
        toPublishRows(base.jobs),
      ).catch(() => {});
    })();
    await slot.__hppSeed;
    periods = (await getStoreData()).periods;
  }
  const active = [...periods].reverse().find((p) => p.status === "BERLAKU") ?? null;
  return { periods, active, rows: active ? await getPublished(active.id) : [] };
}

export function toPublishRows(jobs: JobRow[]): Omit<PublishedRow, "periode">[] {
  return jobs
    .filter((j) => j.minimum !== null && j.acuan !== null)
    .map((j) => ({ kode: j.kode, kategori: j.kategori, pekerjaan: j.pekerjaan, spesifikasi: j.spesifikasi, satuan: j.satuan, minimum: j.minimum!, acuan: j.acuan! }));
}

export async function publish(c: Ctx, meta: { id: string; mulai: string; disetujui: string; catatan: string }, by: string) {
  const rows = toPublishRows(c.snap.jobs);
  if (!rows.length) throw new Error("Tidak ada harga untuk diterbitkan");
  const bad = c.snap.jobs.filter((j) => j.minimum !== null && j.acuan !== null && j.acuan < j.minimum - 0.5);
  if (bad.length) throw new Error(`${bad.length} pekerjaan punya harga acuan di bawah minimum (mis. ${bad[0].kode}). Periksa parameter sebelum menerbitkan.`);
  return publishPeriod({ ...meta, oleh: by, markup: effective(c, "MARKUP_MATERIAL") }, rows);
}

/* ═════════ Accurate ═════════ */
export interface SyncSummary {
  ok: boolean;
  message: string;
  found: number;
  missing: string[];
  scanned: number;
}
export async function syncAccurate(c: Ctx): Promise<SyncSummary> {
  const cfg = accurateConfig();
  if (!cfg) return { ok: false, message: "ACCURATE_API_TOKEN / ACCURATE_SIGNATURE_SECRET belum diisi di environment.", found: 0, missing: [], scanned: 0 };
  const refs = [...new Set(c.snap.resources.map((r) => r.ref).filter(Boolean))];
  if (!refs.length) return { ok: false, message: "Tidak ada consumable yang punya referensi Accurate.", found: 0, missing: [], scanned: 0 };
  const res = await fetchLatestPrices(refs, cfg);
  const at = stamp();
  const rows: AccurateRow[] = Object.entries(res.prices).map(([k, p]) => ({
    ref: refs.find((r) => r.trim().toLowerCase() === k) ?? k,
    nama: p.name ?? "",
    satuan: p.unit ?? "",
    harga: p.price,
    tgl: p.date,
    vendor: p.vendor,
    sumber: p.source,
    diperbarui: at,
  }));
  await saveAccurate(rows);
  return { ok: true, message: `${res.found.length} dari ${refs.length} referensi mendapat harga dari faktur Accurate (${res.invoicesScanned} faktur dibuka).`, found: res.found.length, missing: res.missing, scanned: res.invoicesScanned };
}

export { getParamLog };

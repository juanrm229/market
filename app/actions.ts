"use server";
import { updateTag } from "next/cache";
import { z } from "zod";
import { accurateConfig, diagnose, type Diagnosis } from "@/lib/accurate";
import { getViewer } from "@/lib/session";
import { saveMatrix, upsertUser, writeLog } from "@/lib/panel";
import { PERMS, ROLES, isRole, type Matrix, type Perm, type Viewer } from "@/lib/rbac";
import { getEngine } from "@/lib/hpp/engine";
import { applyParams, changeResource, getCtx, jobDetail, previewImpact, publish, scenarioFrom, syncAccurate, type SyncSummary } from "@/lib/hpp/service";
import { saveArchive } from "@/lib/hpp/store";
import { stamp } from "@/lib/panel";
import type { DetailLine, Impact, JobRow } from "@/lib/hpp/model";

export type R<T = object> = ({ ok: true; message: string } & T) | { ok: false; message: string };

async function authorize(perm: Perm): Promise<Viewer | { ok: false; message: string }> {
  const v = await getViewer();
  if (!v) return { ok: false, message: "Sesi berakhir. Silakan masuk lagi." };
  if (!v.perms.includes(perm)) return { ok: false, message: "Level akses Anda tidak mengizinkan aksi ini." };
  return v;
}
const denied = (x: Viewer | { ok: false; message: string }): x is { ok: false; message: string } => "ok" in x;
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));

/* ═════════ parameter ═════════ */
const EditsSchema = z.record(z.string().max(60), z.number().finite().nullable());

export async function previewParams(edits: Record<string, number | null>): Promise<R<{ impact: Impact }>> {
  const v = await authorize("parameter.lihat");
  if (denied(v)) return v;
  const p = EditsSchema.safeParse(edits);
  if (!p.success) return { ok: false, message: "Nilai parameter tidak valid." };
  try {
    const c = await getCtx();
    return { ok: true, message: "", impact: previewImpact(c, scenarioFrom(c, p.data)) };
  } catch (e) {
    return { ok: false, message: err(e) };
  }
}

export async function applyParameters(edits: Record<string, number | null>, reason: string): Promise<R<{ n: number }>> {
  const v = await authorize("parameter.ubah");
  if (denied(v)) return v;
  const p = EditsSchema.safeParse(edits);
  if (!p.success) return { ok: false, message: "Nilai parameter tidak valid." };
  if (reason.trim().length < 5) return { ok: false, message: "Tulis alasan perubahan (minimal 5 karakter)." };
  try {
    const c = await getCtx();
    const r = await applyParams(c, p.data, v.email, v.role, reason.trim().slice(0, 300));
    if (!r.n) return { ok: true, message: "Tidak ada perubahan nilai.", n: 0 };
    await writeLog({ email: v.email, level: v.role, aksi: "UBAH PARAMETER", detail: `${r.n} parameter · ${Object.keys(p.data).slice(0, 4).join(", ")} · ${reason.trim().slice(0, 120)}` });
    updateTag("store");
    return { ok: true, message: `${r.n} parameter diterapkan ke draf harga. Staff tetap memakai harga terbit sampai Anda menerbitkan periode baru.`, n: r.n };
  } catch (e) {
    return { ok: false, message: `Gagal menyimpan: ${err(e)}` };
  }
}

/* ═════════ consumable ═════════ */
const PatchSchema = z.object({
  mode: z.enum(["AUTO", "MANUAL", ""]).nullable().optional(),
  manual: z.number().positive().nullable().optional(),
  factor: z.number().positive().nullable().optional(),
  ref: z.string().trim().max(120).nullable().optional(),
});

export async function previewResource(code: string, patch: z.input<typeof PatchSchema>): Promise<R<{ impact: Impact }>> {
  const v = await authorize("consumable.lihat");
  if (denied(v)) return v;
  const p = PatchSchema.safeParse(patch);
  if (!p.success) return { ok: false, message: "Nilai tidak valid." };
  try {
    const c = await getCtx();
    const o = { ...(c.ov.resources[code] ?? {}) };
    if (p.data.mode !== undefined) o.locked = p.data.mode === "MANUAL" ? true : p.data.mode === "AUTO" ? false : undefined;
    if (p.data.manual !== undefined && p.data.manual !== null) o.manual = p.data.manual;
    if (p.data.factor !== undefined && p.data.factor !== null) o.factor = p.data.factor;
    if (p.data.ref !== undefined && p.data.ref !== null) o.ref = p.data.ref;
    const scenario = { params: c.ov.params, resources: { ...c.ov.resources, [code]: o } };
    return { ok: true, message: "", impact: previewImpact(c, scenario) };
  } catch (e) {
    return { ok: false, message: err(e) };
  }
}

export async function changeConsumable(code: string, patch: z.input<typeof PatchSchema>, reason: string): Promise<R> {
  const v = await authorize("consumable.ubah");
  if (denied(v)) return v;
  const p = PatchSchema.safeParse(patch);
  if (!p.success) return { ok: false, message: "Nilai tidak valid." };
  if (reason.trim().length < 5) return { ok: false, message: "Tulis alasan perubahan (minimal 5 karakter)." };
  try {
    const c = await getCtx();
    await changeResource(c, code, p.data, v.email, v.role, reason.trim().slice(0, 300));
    await writeLog({ email: v.email, level: v.role, aksi: "UBAH CONSUMABLE", detail: `${code} · ${reason.trim().slice(0, 140)}` });
    updateTag("store");
    return { ok: true, message: `Consumable ${code} diperbarui. HPP draf dihitung ulang.` };
  } catch (e) {
    return { ok: false, message: err(e) };
  }
}

/* ═════════ Accurate ═════════ */
export async function syncFromAccurate(): Promise<R<{ summary: SyncSummary }>> {
  const v = await authorize("accurate.sinkron");
  if (denied(v)) return v;
  try {
    const c = await getCtx();
    const summary = await syncAccurate(c);
    if (!summary.ok) return { ok: false, message: summary.message };
    await writeLog({ email: v.email, level: v.role, aksi: "TARIK ACCURATE", detail: summary.message });
    updateTag("store");
    return { ok: true, message: summary.message, summary };
  } catch (e) {
    return { ok: false, message: `Gagal menarik dari Accurate: ${err(e)}` };
  }
}

export async function testAccurate(): Promise<R<{ diagnosis: Diagnosis }>> {
  const v = await authorize("panel.integrasi");
  if (denied(v)) return v;
  const cfg = accurateConfig();
  if (!cfg) return { ok: false, message: "ACCURATE_API_TOKEN / ACCURATE_SIGNATURE_SECRET belum diisi di environment." };
  try {
    const diagnosis = await diagnose(cfg);
    return { ok: true, message: `Terhubung ke ${diagnosis.host}${diagnosis.db ? ` (${diagnosis.db})` : ""}.`, diagnosis };
  } catch (e) {
    return { ok: false, message: err(e) };
  }
}

/* ═════════ rincian pekerjaan ═════════ */
export async function loadJobDetail(kode: string): Promise<R<{ job: JobRow | null; base: JobRow | null; lines: DetailLine[] }>> {
  const v = await authorize("hpp.lihat");
  if (denied(v)) return v;
  try {
    const c = await getCtx();
    const d = jobDetail(c, kode);
    return { ok: true, message: "", job: d.job ?? null, base: d.base ?? null, lines: d.lines };
  } catch (e) {
    return { ok: false, message: err(e) };
  }
}

/* ═════════ terbitkan harga jual ═════════ */
const PublishSchema = z.object({
  id: z.string().trim().min(3, "Isi ID periode").max(60),
  mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal berlaku tidak valid"),
  disetujui: z.string().trim().min(2, "Isi nama penyetuju").max(80),
  catatan: z.string().trim().max(300).default(""),
});

export async function publishPrices(input: z.input<typeof PublishSchema>): Promise<R<{ jumlah: number }>> {
  const v = await authorize("harga.terbit");
  if (denied(v)) return v;
  const p = PublishSchema.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Data tidak valid" };
  try {
    const c = await getCtx();
    const period = await publish(c, p.data, v.email);
    await writeLog({ email: v.email, level: v.role, aksi: "TERBITKAN HARGA", detail: `${period.id} · ${period.jumlah} pekerjaan · berlaku ${period.mulai} · disetujui ${period.disetujui}` });
    updateTag("store");
    return { ok: true, message: `Periode ${period.id} terbit (${period.jumlah} pekerjaan). Staff kini memakai harga ini.`, jumlah: period.jumlah };
  } catch (e) {
    return { ok: false, message: err(e) };
  }
}

/* ═════════ simpan estimasi ═════════ */
const EstimateSchema = z.object({
  kapal: z.string().trim().min(1).max(120),
  owner: z.string().trim().max(160),
  jenis: z.string().trim().min(1).max(80),
  L: z.number().positive(),
  B: z.number().positive(),
  D: z.number().positive(),
  bottom: z.number().nonnegative(),
  topside: z.number().nonnegative(),
  hari: z.number().nonnegative(),
  replating: z.number().nonnegative(),
  acuan: z.number().nonnegative(),
  minimum: z.number().nonnegative(),
  hpp: z.number().nonnegative().nullable(),
});

export async function saveEstimate(input: z.input<typeof EstimateSchema>): Promise<R> {
  const v = await authorize("estimasi.simpan");
  if (denied(v)) return v;
  const p = EstimateSchema.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Data tidak valid" };
  const e = p.data;
  try {
    await saveArchive({ ...e, waktu: stamp(), oleh: v.email, hpp: v.perms.includes("estimasi.hpp") ? e.hpp : null });
    await writeLog({ email: v.email, level: v.role, aksi: "SIMPAN ESTIMASI", detail: `${e.kapal} · ${e.jenis} · acuan Rp ${Math.round(e.acuan).toLocaleString("id-ID")}` });
    updateTag("store");
    return { ok: true, message: `Estimasi ${e.kapal} tersimpan di riwayat.` };
  } catch (x) {
    return { ok: false, message: `Gagal menyimpan: ${err(x)}` };
  }
}

/* ═════════ integrasi & muat ulang ═════════ */
export async function reloadEngine(): Promise<R<{ sheets: number; ms: number; mode: string }>> {
  const v = await authorize("panel.integrasi");
  if (denied(v)) return v;
  try {
    const e = await getEngine(true);
    ["store", "accurate"].forEach((t) => updateTag(t));
    await writeLog({ email: v.email, level: v.role, aksi: "MUAT ULANG", detail: `Kalkulator HPP dimuat ulang (${e.mode})` });
    return { ok: true, message: e.mode === "live" ? `Kalkulator HPP dimuat ulang: ${e.stats?.sheets} sheet dalam ${((e.stats?.ms ?? 0) / 1000).toFixed(1)} dtk.` : e.mode === "error" ? `Gagal memuat: ${e.error}` : "Mode demo (sheet belum dikonfigurasi).", sheets: e.stats?.sheets ?? 0, ms: e.stats?.ms ?? 0, mode: e.mode };
  } catch (x) {
    return { ok: false, message: err(x) };
  }
}

/* ═════════ pengguna & matriks akses (Superadmin) ═════════ */
const UserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
  nama: z.string().trim().min(2, "Nama wajib diisi").max(80),
  level: z.string().refine(isRole, "Level tidak dikenal"),
  aktif: z.boolean(),
  jabatan: z.string().trim().max(80).default(""),
  catatan: z.string().trim().max(200).default(""),
});

export async function saveUser(input: z.input<typeof UserSchema>): Promise<R> {
  const v = await authorize("panel.pengguna");
  if (denied(v)) return v;
  const p = UserSchema.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Data tidak valid" };
  const u = p.data;
  if (u.email === v.email && (u.level !== "SUPERADMIN" || !u.aktif)) return { ok: false, message: "Anda tidak bisa menurunkan level atau menonaktifkan akun sendiri." };
  try {
    const r = await upsertUser({ ...u, level: u.level as (typeof ROLES)[number] }, v.email);
    await writeLog({ email: v.email, level: v.role, aksi: r === "ditambahkan" ? "TAMBAH PENGGUNA" : "UBAH PENGGUNA", detail: `${u.email} → ${u.level}${u.aktif ? "" : " (nonaktif)"}` });
    updateTag("panel");
    return { ok: true, message: `Pengguna ${u.email} ${r}.` };
  } catch (x) {
    return { ok: false, message: `Gagal menyimpan: ${err(x)}` };
  }
}

export async function saveAccessMatrix(matrix: Record<string, string[]>): Promise<R> {
  const v = await authorize("panel.akses");
  if (denied(v)) return v;
  const valid = new Set<string>(PERMS.map((p) => p.key));
  const clean = Object.fromEntries(ROLES.map((r) => [r, (matrix[r] ?? []).filter((k) => valid.has(k))])) as Matrix;
  ROLES.forEach((r) => {
    if (!clean[r].includes("beranda.lihat")) clean[r].push("beranda.lihat");
  });
  try {
    await saveMatrix(clean);
    await writeLog({ email: v.email, level: v.role, aksi: "UBAH AKSES", detail: ROLES.filter((r) => r !== "SUPERADMIN").map((r) => `${r}: ${clean[r].length} izin`).join(" · ") });
    updateTag("panel");
    return { ok: true, message: "Matriks akses tersimpan. Berlaku dalam ±20 detik untuk semua pengguna." };
  } catch (x) {
    return { ok: false, message: `Gagal menyimpan: ${err(x)}` };
  }
}

"use server";
import { updateTag } from "next/cache";
import { z } from "zod";
import { appendRows, isLive, writeEnabled } from "@/lib/google";
import { getViewer } from "@/lib/session";
import { createApproval, decideApproval, saveMatrix, upsertUser, writeLog } from "@/lib/panel";
import { PERMS, ROLES, isRole, type Matrix, type Perm, type Viewer } from "@/lib/rbac";

export type ActionResult = { ok: true; message: string; demo?: boolean; id?: string } | { ok: false; message: string };

async function authorize(perm: Perm): Promise<Viewer | ActionResult> {
  const v = await getViewer();
  if (!v) return { ok: false, message: "Sesi berakhir. Silakan masuk lagi." };
  if (!v.perms.includes(perm)) return { ok: false, message: "Level akses Anda tidak mengizinkan aksi ini." };
  return v;
}
const denied = (x: Viewer | ActionResult): x is ActionResult => "ok" in x;

/* ───────── Simpan estimasi → Staff Workspace / ARSIP ESTIMASI ───────── */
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

export async function saveEstimate(input: z.input<typeof EstimateSchema>): Promise<ActionResult> {
  const v = await authorize("estimasi.simpan");
  if (denied(v)) return v;
  const parsed = EstimateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  const e = parsed.data;
  // HPP hanya dicatat bila penyimpan memang berhak melihat HPP
  const hpp = v.perms.includes("estimasi.hpp") ? e.hpp : null;
  await writeLog({ email: v.email, level: v.role, aksi: "SIMPAN ESTIMASI", detail: `${e.kapal} · ${e.jenis} · acuan Rp ${Math.round(e.acuan).toLocaleString("id-ID")}` });
  if (!isLive("staff") || !writeEnabled()) {
    return { ok: true, demo: true, message: "Mode demo: estimasi tercatat di log, tetapi tidak ditulis ke spreadsheet." };
  }
  const now = new Date(Date.now() + 7 * 3600_000);
  const waktu = `${now.getUTCMonth() + 1}/${now.getUTCDate()}/${now.getUTCFullYear()}`;
  try {
    await appendRows("staff", "'ARSIP ESTIMASI'!A3:O", [
      [waktu, v.email, e.kapal, e.owner, e.jenis, e.L, e.B, e.D, e.bottom, e.topside, e.hari, e.replating, Math.round(e.acuan), Math.round(e.minimum), hpp === null ? "" : Math.round(hpp)],
    ]);
    updateTag("staff");
    return { ok: true, message: `Estimasi ${e.kapal} tersimpan di ARSIP ESTIMASI.` };
  } catch (err) {
    return { ok: false, message: `Gagal menulis ke spreadsheet: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/* ───────── Pengajuan harga di bawah minimum ───────── */
const ApprovalSchema = z.object({
  kapal: z.string().trim().min(1).max(120),
  owner: z.string().trim().max(160),
  jenis: z.string().trim().max(80),
  acuan: z.number().positive(),
  minimum: z.number().positive(),
  diajukan: z.number().positive(),
  alasan: z.string().trim().min(10, "Tulis alasan minimal 10 karakter").max(600),
});

export async function requestApproval(input: z.input<typeof ApprovalSchema>): Promise<ActionResult> {
  const v = await authorize("approval.ajukan");
  if (denied(v)) return v;
  const p = ApprovalSchema.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Data tidak valid" };
  if (p.data.diajukan >= p.data.minimum) return { ok: false, message: "Harga sudah di atas minimum, tidak perlu persetujuan." };
  try {
    const id = await createApproval({ ...p.data, pemohon: v.email });
    await writeLog({ email: v.email, level: v.role, aksi: "AJUKAN HARGA", detail: `${id} · ${p.data.kapal} · Rp ${Math.round(p.data.diajukan).toLocaleString("id-ID")} (min Rp ${Math.round(p.data.minimum).toLocaleString("id-ID")})` });
    updateTag("panel");
    return { ok: true, id, message: `Pengajuan ${id} terkirim ke Lead Marketing.` };
  } catch (err) {
    return { ok: false, message: `Gagal mengirim: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export async function decide(id: string, status: "DISETUJUI" | "DITOLAK", catatan: string): Promise<ActionResult> {
  const v = await authorize("approval.putuskan");
  if (denied(v)) return v;
  if (status === "DITOLAK" && catatan.trim().length < 5) return { ok: false, message: "Tulis alasan penolakan." };
  try {
    await decideApproval(id, status, v.email, catatan.trim().slice(0, 500));
    await writeLog({ email: v.email, level: v.role, aksi: status === "DISETUJUI" ? "SETUJUI HARGA" : "TOLAK HARGA", detail: `${id}${catatan ? ` · ${catatan.slice(0, 200)}` : ""}` });
    updateTag("panel");
    return { ok: true, message: `Pengajuan ${id} ${status.toLowerCase()}.` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

/* ───────── Pengguna & matriks akses (Superadmin) ───────── */
const UserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
  nama: z.string().trim().min(2, "Nama wajib diisi").max(80),
  level: z.string().refine(isRole, "Level tidak dikenal"),
  aktif: z.boolean(),
  jabatan: z.string().trim().max(80).default(""),
  catatan: z.string().trim().max(200).default(""),
});

export async function saveUser(input: z.input<typeof UserSchema>): Promise<ActionResult> {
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
  } catch (err) {
    return { ok: false, message: `Gagal menyimpan: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export async function saveAccessMatrix(matrix: Record<string, string[]>): Promise<ActionResult> {
  const v = await authorize("panel.akses");
  if (denied(v)) return v;
  const valid = new Set<string>(PERMS.map((p) => p.key));
  const clean = Object.fromEntries(ROLES.map((r) => [r, (matrix[r] ?? []).filter((k) => valid.has(k))])) as Matrix;
  // pengaman: setiap level minimal bisa membuka beranda
  ROLES.forEach((r) => { if (!clean[r].includes("beranda.lihat")) clean[r].push("beranda.lihat"); });
  try {
    await saveMatrix(clean);
    await writeLog({ email: v.email, level: v.role, aksi: "UBAH AKSES", detail: ROLES.filter((r) => r !== "SUPERADMIN").map((r) => `${r}: ${clean[r].length} izin`).join(" · ") });
    updateTag("panel");
    return { ok: true, message: "Matriks akses tersimpan. Berlaku dalam ±20 detik untuk semua pengguna." };
  } catch (err) {
    return { ok: false, message: `Gagal menyimpan: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/* ───────── Input project → Client Scoring / DATA PROJECT ───────── */
const ProjectSchema = z.object({
  perusahaan: z.string().trim().min(2, "Nama perusahaan wajib").max(160),
  contact: z.string().trim().max(160).default(""),
  email: z.string().trim().max(200).default(""),
  telp: z.string().trim().max(60).default(""),
  alamat: z.string().trim().max(200).default(""),
  legal: z.string().trim().max(20).default(""),
  dokTeknis: z.string().trim().max(20).default(""),
  fleet: z.coerce.number().int().nonnegative().optional(),
  referensi: z.string().trim().max(160).default(""),
  kapal: z.string().trim().min(2, "Nama kapal wajib").max(160),
  jenisKapal: z.string().trim().max(80).default(""),
  klass: z.string().trim().max(40).default(""),
  statusDocking: z.string().trim().max(20).default(""),
  periode: z.string().trim().max(20).default(""),
  planArrival: z.string().trim().max(20).default(""),
  naikDock: z.string().trim().max(20).default(""),
  turunDock: z.string().trim().max(20).default(""),
  durasiPlan: z.coerce.number().nonnegative().optional(),
  nilai: z.coerce.number().nonnegative(),
  top: z.string().trim().max(120).default(""),
  margin: z.coerce.number().optional(),
  survey: z.string().trim().max(4).default(""),
  pic: z.string().trim().max(4).default(""),
  referral: z.string().trim().max(10).default(""),
  background: z.string().trim().max(20).default(""),
});

export async function addProject(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const v = await authorize("project.input");
  if (denied(v)) return v;
  const raw = Object.fromEntries([...form.entries()].map(([k, val]) => [k, typeof val === "string" ? val : ""]).filter(([, val]) => val !== ""));
  const parsed = ProjectSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const p = parsed.data;
  await writeLog({ email: v.email, level: v.role, aksi: "INPUT PROJECT", detail: `${p.kapal} · ${p.perusahaan} · Rp ${p.nilai.toLocaleString("id-ID")}` });
  if (!isLive("scoring") || !writeEnabled()) {
    return { ok: true, demo: true, message: `Mode demo: project ${p.kapal} untuk ${p.perusahaan} tervalidasi, tetapi tidak ditulis ke DATA PROJECT.` };
  }
  const d = (iso: string) => (iso ? iso.split("-").reverse().join("/") : ""); // DD/MM/YYYY (locale id)
  // Kolom A..AY sesuai DATA PROJECT. Kolom ⚡ (AZ dst.) adalah ARRAYFORMULA dan terisi otomatis.
  const row: (string | number)[] = new Array(51).fill("");
  const set = (col: number, val: string | number | undefined) => (row[col] = val ?? "");
  set(0, "=ROW()-2");
  set(1, p.perusahaan); set(2, p.contact); set(3, p.email); set(4, p.telp); set(5, p.alamat);
  set(6, p.legal); set(7, p.dokTeknis); set(8, p.fleet); set(9, p.referensi || "-");
  set(10, p.kapal); set(11, p.jenisKapal); set(13, p.klass); set(15, p.statusDocking);
  set(16, /^\d{4}-\d{2}$/.test(p.periode) ? `01/${p.periode.slice(5)}/${p.periode.slice(0, 4)}` : p.periode);
  set(18, d(p.planArrival)); set(20, d(p.naikDock)); set(22, d(p.turunDock)); set(24, p.durasiPlan);
  set(25, p.nilai); set(38, p.survey); set(39, p.top); set(41, p.margin); set(47, p.pic || p.survey); set(49, p.referral || "Tidak"); set(50, p.background);
  try {
    await appendRows("scoring", "'DATA PROJECT'!A3:AY", [row]);
    updateTag("scoring");
    return { ok: true, message: `Project ${p.kapal} (${p.perusahaan}) masuk ke DATA PROJECT. Skor client dihitung ulang otomatis.` };
  } catch (err) {
    return { ok: false, message: `Gagal menulis: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/* ───────── Sinkron ulang (buang cache) ───────── */
export async function resync(): Promise<ActionResult> {
  const v = await authorize("panel.integrasi");
  if (denied(v)) return v;
  ["hpp", "staff", "accurate", "scoring", "panel"].forEach((k) => updateTag(k));
  await writeLog({ email: v.email, level: v.role, aksi: "SINKRON ULANG", detail: "Cache semua sumber dibersihkan" });
  return { ok: true, message: "Cache dibersihkan — data dibaca ulang dari spreadsheet." };
}

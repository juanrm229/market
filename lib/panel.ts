import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { appendRows, batchGet, isLive, updateValues } from "./google";
import { bool, num, str, type Cell } from "./parse";
import { DEFAULT_MATRIX, PERMS, ROLES, isRole, type Matrix, type Perm, type Role } from "./rbac";

/* ═════════ Tipe ═════════ */
export interface PanelUser {
  email: string;
  nama: string;
  level: Role;
  aktif: boolean;
  jabatan: string;
  ditambahkan: string;
  oleh: string;
  loginTerakhir: string;
  catatan: string;
  row: number;
}

export type ApprovalStatus = "MENUNGGU" | "DISETUJUI" | "DITOLAK" | "DIBATALKAN";
export interface Approval {
  id: string;
  waktu: string;
  pemohon: string;
  kapal: string;
  owner: string;
  jenis: string;
  acuan: number;
  minimum: number;
  diajukan: number;
  alasan: string;
  status: ApprovalStatus;
  oleh: string;
  waktuKeputusan: string;
  catatan: string;
  row: number;
}

export interface LogEntry {
  waktu: string;
  email: string;
  level: string;
  aksi: string;
  detail: string;
  sumber: string;
}

export interface PanelData {
  mode: "live" | "demo" | "error";
  error?: string;
  users: PanelUser[];
  matrix: Matrix;
  approvals: Approval[];
  logs: LogEntry[];
}

/** Stempel waktu WIB sebagai teks (apostrof = disimpan apa adanya di Sheets). */
export function stamp(d = new Date()): string {
  const j = new Date(d.getTime() + 7 * 3600_000).toISOString();
  return `${j.slice(0, 10)} ${j.slice(11, 16)}`;
}

/* ═════════ Mode demo: penyimpanan di memori proses ═════════ */
type DemoStore = Omit<PanelData, "mode" | "error">;
const g = globalThis as unknown as { __mnbPanel?: DemoStore };
function demoStore(): DemoStore {
  if (!g.__mnbPanel) {
    const now = stamp();
    const mk = (email: string, nama: string, level: Role, jabatan: string, row: number): PanelUser => ({
      email, nama, level, aktif: true, jabatan, ditambahkan: "2026-11-20", oleh: "setup awal", loginTerakhir: "", catatan: "Akun demo", row,
    });
    g.__mnbPanel = {
      users: [
        mk("admin@demo.mnb", "Admin Demo", "SUPERADMIN", "Pemilik sistem", 2),
        mk("lead@demo.mnb", "Lead Marketing Demo", "LEAD MARKETING", "Lead Marketing", 3),
        mk("komersil@demo.mnb", "Komersil Demo", "KOMERSIL", "Staf Komersil", 4),
        mk("staff@demo.mnb", "Staff Demo", "STAFF", "Estimator", 5),
      ],
      matrix: structuredClone(DEFAULT_MATRIX),
      approvals: [
        { id: "AP-DEMO-0001", waktu: now, pemohon: "staff@demo.mnb", kapal: "TB. ARUNA 12", owner: "PT. ARUNIKA SAMUDRA LINES", jenis: "Tugboat (TB)", acuan: 296_400_000, minimum: 274_100_000, diajukan: 266_000_000, alasan: "Client repeat order, pembanding galangan lain lebih murah 8%.", status: "MENUNGGU", oleh: "", waktuKeputusan: "", catatan: "", row: 2 },
      ],
      logs: [{ waktu: now, email: "system", level: "", aksi: "DEMO", detail: "Panel demo dimulai (data di memori, hilang saat server restart)", sumber: "web" }],
    };
  }
  return g.__mnbPanel;
}

/* ═════════ Baca ═════════ */
async function readLive(): Promise<Omit<PanelData, "mode">> {
  "use cache";
  cacheLife("panel");
  cacheTag("panel");
  const [u, a, p, l] = await batchGet("panel", ["'PENGGUNA'!A1:I", "'AKSES'!A1:G", "'PERSETUJUAN'!A1:P", "'LOG AKTIVITAS'!A1:F"]);
  const users: PanelUser[] = [];
  u.slice(1).forEach((r, i) => {
    const email = str(r[0]).toLowerCase();
    const level = str(r[2]).toUpperCase();
    if (!email || !isRole(level)) return;
    users.push({ email, nama: str(r[1]), level, aktif: bool(r[3]), jabatan: str(r[4]), ditambahkan: str(r[5]), oleh: str(r[6]), loginTerakhir: str(r[7]), catatan: str(r[8]), row: i + 2 });
  });
  const matrix: Matrix = { STAFF: [], KOMERSIL: [], "LEAD MARKETING": [], SUPERADMIN: PERMS.map((x) => x.key) };
  const known = new Set<string>(PERMS.map((x) => x.key));
  const seen = new Set<string>();
  a.slice(1).forEach((r) => {
    const k = str(r[0]);
    if (!known.has(k)) return;
    seen.add(k);
    (["STAFF", "KOMERSIL", "LEAD MARKETING"] as const).forEach((role, ci) => {
      if (bool(r[3 + ci])) matrix[role].push(k as Perm);
    });
  });
  // izin baru yang belum ada di sheet → pakai default
  PERMS.forEach((x) => {
    if (!seen.has(x.key)) (["STAFF", "KOMERSIL", "LEAD MARKETING"] as const).forEach((role) => DEFAULT_MATRIX[role].includes(x.key) && matrix[role].push(x.key));
  });
  const approvals: Approval[] = [];
  p.slice(1).forEach((r, i) => {
    const id = str(r[0]);
    if (!id) return;
    approvals.push({
      id, waktu: str(r[1]), pemohon: str(r[2]), kapal: str(r[3]), owner: str(r[4]), jenis: str(r[5]),
      acuan: num(r[6]) ?? 0, minimum: num(r[7]) ?? 0, diajukan: num(r[8]) ?? 0, alasan: str(r[11]),
      status: (str(r[12]).toUpperCase() || "MENUNGGU") as ApprovalStatus, oleh: str(r[13]), waktuKeputusan: str(r[14]), catatan: str(r[15]), row: i + 2,
    });
  });
  const logs: LogEntry[] = l
    .slice(1)
    .filter((r) => str(r[0]))
    .map((r) => ({ waktu: str(r[0]), email: str(r[1]), level: str(r[2]), aksi: str(r[3]), detail: str(r[4]), sumber: str(r[5]) }))
    .reverse()
    .slice(0, 500);
  return { users, matrix, approvals: approvals.reverse(), logs };
}

export async function getPanelData(): Promise<PanelData> {
  if (!isLive("panel")) {
    const d = demoStore();
    return { mode: "demo", users: [...d.users], matrix: d.matrix, approvals: [...d.approvals].reverse(), logs: [...d.logs].reverse() };
  }
  try {
    return { mode: "live", ...(await readLive()) };
  } catch (e) {
    console.error("[panel]", e);
    return { mode: "error", error: e instanceof Error ? e.message : String(e), users: [], matrix: DEFAULT_MATRIX, approvals: [], logs: [] };
  }
}

/* ═════════ Tulis ═════════ */
const asText = (s: string) => `'${s}`;

export async function writeLog(e: Omit<LogEntry, "waktu" | "sumber"> & { sumber?: string }) {
  const entry: LogEntry = { waktu: stamp(), sumber: "web", ...e };
  if (!isLive("panel")) {
    demoStore().logs.push(entry);
    return;
  }
  try {
    await appendRows("panel", "'LOG AKTIVITAS'!A1:F", [[asText(entry.waktu), entry.email, entry.level, entry.aksi, entry.detail.slice(0, 900), entry.sumber]]);
  } catch (err) {
    console.error("[panel:log]", err);
  }
}

export async function touchLogin(email: string) {
  if (!isLive("panel")) {
    const u = demoStore().users.find((x) => x.email === email);
    if (u) u.loginTerakhir = stamp();
    return;
  }
  const d = await getPanelData();
  const u = d.users.find((x) => x.email === email);
  if (u) await updateValues("panel", `'PENGGUNA'!H${u.row}`, [[asText(stamp())]]).catch(() => {});
}

export async function upsertUser(input: { email: string; nama: string; level: Role; aktif: boolean; jabatan: string; catatan: string }, by: string) {
  const email = input.email.trim().toLowerCase();
  if (!isLive("panel")) {
    const s = demoStore();
    const ex = s.users.find((u) => u.email === email);
    if (ex) Object.assign(ex, { ...input, email });
    else s.users.push({ ...input, email, ditambahkan: stamp().slice(0, 10), oleh: by, loginTerakhir: "", row: s.users.length + 2 });
    return ex ? "diperbarui" : "ditambahkan";
  }
  const d = await getPanelData();
  const ex = d.users.find((u) => u.email === email);
  if (ex) {
    await updateValues("panel", `'PENGGUNA'!A${ex.row}:E${ex.row}`, [[email, input.nama, input.level, input.aktif, input.jabatan]]);
    await updateValues("panel", `'PENGGUNA'!I${ex.row}`, [[input.catatan]]);
    return "diperbarui";
  }
  await appendRows("panel", "'PENGGUNA'!A1:I", [[email, input.nama, input.level, input.aktif, input.jabatan, asText(stamp().slice(0, 10)), by, "", input.catatan]]);
  return "ditambahkan";
}

export async function saveMatrix(matrix: Matrix) {
  if (!isLive("panel")) {
    demoStore().matrix = { ...matrix, SUPERADMIN: PERMS.map((p) => p.key) };
    return;
  }
  const [a] = await batchGet("panel", ["'AKSES'!A1:G"]);
  const rows = a.slice(1);
  const present = new Set(rows.map((r) => str(r[0])));
  const update: Cell[][] = rows.map((r) => {
    const k = str(r[0]) as Perm;
    return ROLES.map((role) => (role === "SUPERADMIN" ? true : matrix[role].includes(k)));
  });
  if (update.length) await updateValues("panel", `'AKSES'!D2:G${update.length + 1}`, update);
  const missing = PERMS.filter((p) => !present.has(p.key));
  if (missing.length) {
    await appendRows("panel", "'AKSES'!A1:G", missing.map((p) => [p.key, p.label, p.modul, ...ROLES.map((role) => (role === "SUPERADMIN" ? true : matrix[role].includes(p.key)))]));
  }
}

export async function createApproval(a: Omit<Approval, "id" | "waktu" | "status" | "oleh" | "waktuKeputusan" | "catatan" | "row">) {
  const id = `AP-${stamp().slice(2, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const waktu = stamp();
  if (!isLive("panel")) {
    const s = demoStore();
    s.approvals.push({ ...a, id, waktu, status: "MENUNGGU", oleh: "", waktuKeputusan: "", catatan: "", row: s.approvals.length + 2 });
    return id;
  }
  // J & K adalah ARRAYFORMULA di header → dikosongkan (null) agar tidak ditimpa
  await appendRows("panel", "'PERSETUJUAN'!A1:P", [[id, asText(waktu), a.pemohon, a.kapal, a.owner, a.jenis, Math.round(a.acuan), Math.round(a.minimum), Math.round(a.diajukan), null, null, a.alasan, "MENUNGGU", "", "", ""]]);
  return id;
}

export async function decideApproval(id: string, status: Exclude<ApprovalStatus, "MENUNGGU">, by: string, catatan: string) {
  const waktu = stamp();
  if (!isLive("panel")) {
    const ap = demoStore().approvals.find((x) => x.id === id);
    if (!ap) throw new Error("Pengajuan tidak ditemukan");
    if (ap.status !== "MENUNGGU") throw new Error(`Pengajuan sudah ${ap.status.toLowerCase()}`);
    Object.assign(ap, { status, oleh: by, waktuKeputusan: waktu, catatan });
    return ap;
  }
  const [p] = await batchGet("panel", ["'PERSETUJUAN'!A1:P"]);
  const idx = p.findIndex((r) => str(r[0]) === id);
  if (idx < 1) throw new Error("Pengajuan tidak ditemukan");
  const cur = str(p[idx][12]).toUpperCase();
  if (cur && cur !== "MENUNGGU") throw new Error(`Pengajuan sudah ${cur.toLowerCase()}`);
  await updateValues("panel", `'PERSETUJUAN'!M${idx + 1}:P${idx + 1}`, [[status, by, asText(waktu), catatan]]);
  return { id, kapal: str(p[idx][3]), pemohon: str(p[idx][2]) };
}

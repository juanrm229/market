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
  const [u, a, l] = await batchGet("panel", ["'PENGGUNA'!A1:I", "'AKSES'!A1:G", "'LOG AKTIVITAS'!A1:F"]);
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
  const logs: LogEntry[] = l
    .slice(1)
    .filter((r) => str(r[0]))
    .map((r) => ({ waktu: str(r[0]), email: str(r[1]), level: str(r[2]), aksi: str(r[3]), detail: str(r[4]), sumber: str(r[5]) }))
    .reverse()
    .slice(0, 500);
  return { users, matrix, logs };
}

export async function getPanelData(): Promise<PanelData> {
  if (!isLive("panel")) {
    const d = demoStore();
    return { mode: "demo", users: [...d.users], matrix: d.matrix, logs: [...d.logs].reverse() };
  }
  try {
    return { mode: "live", ...(await readLive()) };
  } catch (e) {
    console.error("[panel]", e);
    return { mode: "error", error: e instanceof Error ? e.message : String(e), users: [], matrix: DEFAULT_MATRIX, logs: [] };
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

/* Level pengguna & hak akses. Sumber kebenaran default; matriks di sheet AKSES
   (MNB Control Panel) dapat menimpanya, kecuali SUPERADMIN yang selalu penuh. */

export const ROLES = ["STAFF", "KOMERSIL", "LEAD MARKETING", "SUPERADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_META: Record<Role, { label: string; desc: string; color: string }> = {
  STAFF: { label: "Staff", desc: "Estimasi & workload, harga jual, material terbaru", color: "var(--s1)" },
  KOMERSIL: { label: "Komersil", desc: "+ client intelligence, pipeline, input project", color: "var(--s3)" },
  "LEAD MARKETING": { label: "Lead Marketing", desc: "+ HPP, harga beli & vendor, persetujuan harga", color: "var(--s4)" },
  SUPERADMIN: { label: "Superadmin", desc: "Akses penuh + pengguna, matriks akses, integrasi", color: "var(--s5)" },
};

export const PERMS = [
  { key: "beranda.lihat", label: "Membuka beranda", modul: "Umum" },
  { key: "estimasi.pakai", label: "Membuat estimasi & rincian biaya RB", modul: "Estimasi" },
  { key: "estimasi.simpan", label: "Menyimpan estimasi ke arsip", modul: "Estimasi" },
  { key: "estimasi.hpp", label: "Melihat HPP & margin di estimasi", modul: "Estimasi" },
  { key: "arsip.milik", label: "Arsip estimasi milik sendiri", modul: "Arsip" },
  { key: "arsip.semua", label: "Semua arsip estimasi", modul: "Arsip" },
  { key: "harga.jual", label: "Database harga jual (minimum & acuan)", modul: "Database" },
  { key: "harga.hpp", label: "Database HPP, markup & pembanding pasar", modul: "Database" },
  { key: "material.jual", label: "Harga jual material terbaru", modul: "Material" },
  { key: "material.beli", label: "Harga beli, vendor, faktur & stok", modul: "Material" },
  { key: "klien.lihat", label: "Client Intelligence & Client 360", modul: "Client" },
  { key: "pipeline.lihat", label: "Pipeline docking", modul: "Client" },
  { key: "project.input", label: "Input project baru", modul: "Client" },
  { key: "approval.ajukan", label: "Mengajukan harga di bawah minimum", modul: "Persetujuan" },
  { key: "approval.putuskan", label: "Memutuskan harga di bawah minimum", modul: "Persetujuan" },
  { key: "panel.log", label: "Log aktivitas", modul: "Control panel" },
  { key: "panel.integrasi", label: "Status sumber data & sinkron", modul: "Control panel" },
  { key: "panel.pengguna", label: "Mengelola pengguna", modul: "Control panel" },
  { key: "panel.akses", label: "Mengubah matriks akses", modul: "Control panel" },
] as const;
export type Perm = (typeof PERMS)[number]["key"];

const STAFF: Perm[] = ["beranda.lihat", "estimasi.pakai", "estimasi.simpan", "arsip.milik", "harga.jual", "material.jual", "approval.ajukan"];
const KOMERSIL: Perm[] = [...STAFF, "arsip.semua", "klien.lihat", "pipeline.lihat", "project.input"];
const LEAD: Perm[] = [...KOMERSIL, "estimasi.hpp", "harga.hpp", "material.beli", "approval.putuskan", "panel.log", "panel.integrasi"];

export const DEFAULT_MATRIX: Record<Role, Perm[]> = {
  STAFF,
  KOMERSIL,
  "LEAD MARKETING": LEAD,
  SUPERADMIN: PERMS.map((p) => p.key),
};

export type Matrix = Record<Role, Perm[]>;

export function isRole(v: string): v is Role {
  return (ROLES as readonly string[]).includes(v);
}

export function can(matrix: Matrix, role: Role, perm: Perm): boolean {
  if (role === "SUPERADMIN") return true;
  return matrix[role]?.includes(perm) ?? false;
}

export interface SessionUser {
  email: string;
  name: string;
  role: Role;
  demo?: boolean;
}

export interface Viewer extends SessionUser {
  perms: Perm[];
}

/** Menu → izin yang dibutuhkan. */
export const NAV = [
  { href: "/", label: "Beranda", hint: "Ringkasan sesuai level", icon: "LayoutGrid", group: "Utama", perm: "beranda.lihat" },
  { href: "/estimasi", label: "Estimasi & Workload", hint: "Volume → harga terbit → RB", icon: "Ship", group: "Kerja", perm: "estimasi.pakai" },
  { href: "/arsip", label: "Arsip Estimasi", hint: "Riwayat & kalibrasi", icon: "Archive", group: "Kerja", perm: "arsip.milik" },
  { href: "/harga-jasa", label: "Database Harga", hint: "Harga jual minimum & acuan", icon: "Receipt", group: "Database", perm: "harga.jual" },
  { href: "/material", label: "Material Terbaru", hint: "Harga material & perubahan", icon: "Package", group: "Database", perm: "material.jual" },
  { href: "/klien", label: "Client Intelligence", hint: "Skor, level, RFM", icon: "Users", group: "Client", perm: "klien.lihat" },
  { href: "/pipeline", label: "Pipeline Docking", hint: "Kapal jatuh tempo", icon: "Radar", group: "Client", perm: "pipeline.lihat" },
  { href: "/panel", label: "Control Panel", hint: "Pengguna, akses, persetujuan, log", icon: "ShieldCheck", group: "Sistem", perm: "approval.ajukan" },
] as const;

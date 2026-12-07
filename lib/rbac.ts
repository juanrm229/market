/* Level pengguna & hak akses. Matriks di sheet AKSES (MNB Control Panel) dapat menimpa default
   ini, kecuali SUPERADMIN yang selalu penuh. */

export const ROLES = ["STAFF", "KOMERSIL", "LEAD MARKETING", "SUPERADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_META: Record<Role, { label: string; desc: string; color: string }> = {
  STAFF: { label: "Staff", desc: "Estimasi & harga jual terbit", color: "var(--s1)" },
  KOMERSIL: { label: "Komersil", desc: "+ HPP, parameter & consumable (ubah)", color: "var(--s3)" },
  "LEAD MARKETING": { label: "Lead Marketing", desc: "+ terbitkan harga jual", color: "var(--s4)" },
  SUPERADMIN: { label: "Superadmin", desc: "Akses penuh + pengguna & integrasi", color: "var(--s5)" },
};

export const PERMS = [
  { key: "beranda.lihat", label: "Membuka beranda", modul: "Umum" },
  { key: "estimasi.pakai", label: "Membuat estimasi & rincian biaya", modul: "Estimasi" },
  { key: "estimasi.simpan", label: "Menyimpan estimasi ke riwayat", modul: "Estimasi" },
  { key: "estimasi.draf", label: "Estimasi dengan harga draf (parameter aktif)", modul: "Estimasi" },
  { key: "estimasi.hpp", label: "Melihat HPP & margin di estimasi", modul: "Estimasi" },
  { key: "arsip.milik", label: "Riwayat estimasi milik sendiri", modul: "Estimasi" },
  { key: "arsip.semua", label: "Semua riwayat estimasi", modul: "Estimasi" },
  { key: "hpp.lihat", label: "Database HPP & rincian komponen", modul: "HPP" },
  { key: "parameter.lihat", label: "Melihat parameter HPP & harga jual", modul: "HPP" },
  { key: "parameter.ubah", label: "Mengubah parameter (terapkan ke draf)", modul: "HPP" },
  { key: "consumable.lihat", label: "Melihat consumable & harga Accurate", modul: "HPP" },
  { key: "consumable.ubah", label: "Mengubah consumable (kunci manual, referensi)", modul: "HPP" },
  { key: "accurate.sinkron", label: "Menarik harga dari API Accurate", modul: "HPP" },
  { key: "harga.jual", label: "Harga jual terbit (jasa & material)", modul: "Harga jual" },
  { key: "harga.draf", label: "Melihat harga jual draf & selisih ke terbit", modul: "Harga jual" },
  { key: "harga.terbit", label: "Menerbitkan periode harga jual", modul: "Harga jual" },
  { key: "panel.log", label: "Log aktivitas", modul: "Control panel" },
  { key: "panel.integrasi", label: "Status sumber data & sinkron", modul: "Control panel" },
  { key: "panel.pengguna", label: "Mengelola pengguna", modul: "Control panel" },
  { key: "panel.akses", label: "Mengubah matriks akses", modul: "Control panel" },
] as const;
export type Perm = (typeof PERMS)[number]["key"];

const STAFF: Perm[] = ["beranda.lihat", "estimasi.pakai", "estimasi.simpan", "arsip.milik", "harga.jual"];
const KOMERSIL: Perm[] = [
  ...STAFF,
  "estimasi.draf", "estimasi.hpp", "arsip.semua", "hpp.lihat", "parameter.lihat", "parameter.ubah",
  "consumable.lihat", "consumable.ubah", "accurate.sinkron", "harga.draf",
];
const LEAD: Perm[] = [...KOMERSIL, "harga.terbit", "panel.log", "panel.integrasi"];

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

/** Menu → izin yang dibutuhkan. `icon` = nama ikon di components/icons. */
export const NAV = [
  { href: "/", label: "Beranda", hint: "Papan harga & ringkasan", icon: "plan", group: "Utama", perm: "beranda.lihat" },
  { href: "/estimasi", label: "Estimasi", hint: "Volume → harga → rincian biaya", icon: "hull", group: "Harga", perm: "estimasi.pakai" },
  { href: "/hpp", label: "HPP", hint: "Database, rincian & dampak", icon: "layers", group: "Harga", perm: "hpp.lihat" },
  { href: "/parameter", label: "Parameter", hint: "Solar, upah, indeks, margin", icon: "dials", group: "Harga", perm: "parameter.lihat" },
  { href: "/consumable", label: "Consumable", hint: "Harga Accurate & kunci manual", icon: "rod", group: "Harga", perm: "consumable.lihat" },
  { href: "/harga-jual", label: "Harga Jual", hint: "Daftar terbit: jasa & material", icon: "tag", group: "Harga", perm: "harga.jual" },
  { href: "/panel", label: "Control Panel", hint: "Pengguna, akses, log, integrasi", icon: "anchor", group: "Sistem", perm: "panel.log" },
] as const;

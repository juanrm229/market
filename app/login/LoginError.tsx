"use client";
import { useSearchParams } from "next/navigation";

const MSG: Record<string, string> = {
  "belum-terdaftar": "Email Google ini belum terdaftar. Minta Superadmin menambahkannya di Control Panel → Pengguna.",
  nonaktif: "Akun Anda dinonaktifkan. Hubungi Superadmin.",
  state: "Sesi login kedaluwarsa. Coba lagi.",
  google: "Google menolak proses login. Coba lagi.",
  email: "Email Google belum terverifikasi.",
  "google-off": "Login Google belum dipasang.",
  "demo-off": "Mode demo dimatikan karena data live / login Google aktif.",
};

export function LoginError() {
  const e = useSearchParams().get("error");
  if (!e) return null;
  return <div className="mt-5 rounded-2xl border border-[color-mix(in_oklab,var(--bad)_35%,transparent)] bg-[color-mix(in_oklab,var(--bad)_8%,transparent)] px-4 py-3 text-[13px] text-bad">{MSG[e] ?? "Gagal masuk."}</div>;
}

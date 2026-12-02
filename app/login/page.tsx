import { Suspense } from "react";
import { demoLoginAllowed, googleAuthEnabled } from "@/lib/auth";
import { ROLES, ROLE_META } from "@/lib/rbac";
import { Logo } from "@/components/shell/Logo";
import { YardMap } from "@/components/YardMap";
import { LoginError } from "./LoginError";

export const metadata = { title: "Masuk" };

export default function LoginPage() {
  const google = googleAuthEnabled();
  const demo = demoLoginAllowed();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block" data-theme="dark" style={{ background: "#0b100c" }}>
        <div className="absolute inset-0 opacity-90"><YardMap variant="hero" /></div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0b100c] via-[#0b100c]/70 to-transparent p-12 pt-40 text-[#eef2ea]">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#ebc776]">PT MERANTI NUSA BAHARI · YARD OS</div>
          <h1 className="mt-3 max-w-lg text-[40px] font-semibold leading-[1.05] tracking-[-0.03em]">Estimasi, harga & client galangan dalam satu sistem.</h1>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-[#a8b2a5]">Terhubung langsung ke Kalkulator HPP, Staff Workspace, Accurate Live dan Smart Client Scoring. Setiap level hanya melihat data yang menjadi haknya.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">
          <div className="mb-10 flex items-center gap-3">
            <Logo size={44} />
            <div>
              <div className="text-[17px] font-semibold tracking-tight">MNB Yard OS</div>
              <div className="text-[12px] text-ink-3">Masuk untuk melanjutkan</div>
            </div>
          </div>
          <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.02em]">Selamat datang kembali</h2>
          <p className="mt-2 text-[14px] text-ink-2">Gunakan akun Google yang sudah didaftarkan Superadmin di Control Panel.</p>
          <Suspense><LoginError /></Suspense>
          {google ? (
            <a href="/api/auth/google" className="btn btn-primary mt-8 h-12 w-full !text-[15px]">
              <GoogleIcon /> Masuk dengan Google
            </a>
          ) : (
            <div className="mt-8 rounded-2xl border border-dashed border-line-2 p-4 text-[13px] text-ink-2">
              Login Google belum dipasang. Isi <code className="font-mono text-[12px]">AUTH_GOOGLE_ID</code>, <code className="font-mono text-[12px]">AUTH_GOOGLE_SECRET</code> dan <code className="font-mono text-[12px]">AUTH_SECRET</code> di environment.
            </div>
          )}
          {demo && (
            <div className="mt-8">
              <div className="block-no mb-3">MODE DEMO · COBA SEBAGAI</div>
              <form action="/api/auth/demo" method="post" className="grid grid-cols-2 gap-2">
                {ROLES.map((r) => (
                  <button key={r} name="role" value={r} className="tile !rounded-2xl p-3 text-left transition hover:-translate-y-0.5">
                    <span className="mb-2 block h-2 w-8 rounded-full" style={{ background: ROLE_META[r].color }} />
                    <span className="block text-[13.5px] font-semibold">{ROLE_META[r].label}</span>
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-ink-3">{ROLE_META[r].desc}</span>
                  </button>
                ))}
              </form>
              <p className="mt-3 text-[11.5px] text-ink-3">Data sintetis. Mode demo mati otomatis begitu spreadsheet live atau login Google dipasang.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

import { Suspense } from "react";
import { demoLoginAllowed, googleAuthEnabled } from "@/lib/auth";
import { ROLES, ROLE_META } from "@/lib/rbac";
import { Logo } from "@/components/shell/Logo";
import { LoginError } from "./LoginError";

export const metadata = { title: "Masuk" };

export default function LoginPage() {
  const google = googleAuthEnabled();
  const demo = demoLoginAllowed();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden border-r border-rule-2 lg:block" data-theme="dark" style={{ background: "var(--paper)", color: "var(--ink)" }}>
        <LinesPlan />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <div className="mono text-[11px] uppercase tracking-[0.22em] text-accent">PT Meranti Nusa Bahari · Lembar Lofting</div>
          <h1 className="display mt-3 max-w-xl text-[64px] uppercase">Satu acuan harga untuk seluruh galangan.</h1>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ink-2">Estimasi, HPP, dan harga jual — dihitung dari Kalkulator HPP, consumable langsung dari Accurate. Setiap level hanya melihat bagian yang menjadi wewenangnya.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">
          <div className="mb-10 flex items-center gap-3">
            <Logo size={44} />
            <div>
              <div className="display text-[26px] uppercase leading-none">MNB Yard OS</div>
              <div className="mono mt-1 text-[10.5px] uppercase tracking-[0.16em] text-ink-3">Masuk untuk melanjutkan</div>
            </div>
          </div>
          <p className="text-[14px] text-ink-2">Gunakan akun Google yang sudah didaftarkan Superadmin di Control Panel.</p>
          <Suspense><LoginError /></Suspense>
          {google ? (
            <a href="/api/auth/google" className="btn btn-ink mt-6 h-12 w-full !text-[15px]">
              <GoogleIcon /> Masuk dengan Google
            </a>
          ) : (
            <div className="mt-6 border border-dashed border-rule-2 p-4 text-[13px] text-ink-2">
              Login Google belum dipasang. Isi <code className="mono text-[12px]">AUTH_GOOGLE_ID</code>, <code className="mono text-[12px]">AUTH_GOOGLE_SECRET</code> dan <code className="mono text-[12px]">AUTH_SECRET</code> di environment.
            </div>
          )}
          {demo && (
            <div className="mt-8">
              <div className="dim mb-3">Mode demo · coba sebagai</div>
              <form action="/api/auth/demo" method="post" className="grid grid-cols-2 gap-2">
                {ROLES.map((r) => (
                  <button key={r} name="role" value={r} className="plate p-3 text-left transition-colors hover:bg-plate-2">
                    <span className="mb-2 block h-1 w-8" style={{ background: ROLE_META[r].color }} />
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

/** Gambar rencana garis (lines plan): sheer, buttock & waterline — dibuat dengan SVG murni. */
function LinesPlan() {
  const stations = Array.from({ length: 21 }, (_, i) => i);
  return (
    <svg viewBox="0 0 800 560" preserveAspectRatio="xMidYMid meet" className="absolute inset-x-0 top-0 h-[62%] w-full" aria-hidden>
      <g fill="none" stroke="var(--ink)" strokeOpacity={0.22} strokeWidth={1}>
        {stations.map((i) => (
          <line key={i} x1={60 + i * 34} x2={60 + i * 34} y1={70} y2={300} strokeOpacity={i % 5 === 0 ? 0.4 : 0.16} />
        ))}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M60 ${300 - i * 38}C260 ${300 - i * 38 - 8} 520 ${300 - i * 38 - 6} 740 ${262 - i * 28}`} strokeOpacity={0.3} />
        ))}
      </g>
      <path d="M60 128C220 118 520 118 740 150L700 292C560 306 260 306 96 296Z" fill="var(--accent)" fillOpacity={0.06} stroke="var(--ink)" strokeWidth={1.8} />
      <path d="M60 128L96 296M740 150L700 292" stroke="var(--ink)" strokeWidth={1.4} />
      <g fill="none" stroke="var(--accent)" strokeWidth={1.4}>
        <path d="M60 128C220 118 520 118 740 150" />
        <path d="M80 212C260 202 520 204 722 222" strokeDasharray="6 5" />
      </g>
      <g fill="none" stroke="var(--ink)" strokeOpacity={0.5}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M${130 + i * 86} 300C${130 + i * 86 - 40} 250 ${130 + i * 86 - 30} 190 ${130 + i * 86} 124`} />
        ))}
      </g>
      <g className="mono" fontSize={9} fill="var(--ink-3)" letterSpacing={1.5}>
        <text x={60} y={332}>AP</text><text x={404} y={332}>⌀ MIDSHIP</text><text x={724} y={332}>FP</text>
        <text x={742} y={214}>WL 1</text><text x={742} y={158}>SHEER</text>
      </g>
      <path d="M60 320H740M60 314v12M740 314v12" stroke="var(--ink-3)" strokeWidth={1} fill="none" />
    </svg>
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

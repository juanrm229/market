import { Suspense } from "react";
import { CheckCircle2, CircleDashed, ExternalLink } from "lucide-react";
import { getAllStatus, getJobData, getMaterialData, getScoringData, getStaffData } from "@/lib/data";
import { getPanelData } from "@/lib/panel";
import { SOURCES, isLive, sheetUrl } from "@/lib/google";
import { googleAuthEnabled } from "@/lib/auth";
import { fmt } from "@/lib/format";
import { Guard, PageSkeleton } from "@/components/Guard";
import { StatusPill, Tile } from "@/components/ui/primitives";
import { IntegrationMap } from "@/components/IntegrationMap";
import { ResyncButton } from "./ResyncButton";

export const metadata = { title: "Integrasi" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="panel.integrasi">{(v) => <I superadmin={v.role === "SUPERADMIN"} />}</Guard>
    </Suspense>
  );
}

async function I({ superadmin }: { superadmin: boolean }) {
  const [status, job, staff, mat, sc, panel] = await Promise.all([getAllStatus(), getJobData(), getStaffData(), getMaterialData(), getScoringData(), getPanelData()]);
  const counts: Record<string, string> = {
    hpp: `${fmt.n(job.jobs.length)} pekerjaan · ${job.market.length} harga pasar · ${job.periods.length} periode`,
    staff: `${fmt.n(staff.published.length)} harga terbit · ${staff.archive.length} arsip · ${staff.model.calibration.length} kapal kalibrasi`,
    accurate: `${fmt.n(mat.materials.length)} material · ${fmt.n(mat.purchases.length)} baris faktur · ${fmt.n(mat.stock.length)} stok`,
    scoring: `${fmt.n(sc.projects.length)} project · ${sc.clients.length} client · ${sc.pipeline.length} kapal`,
  };
  const env = [
    ["Service account Google (baca/tulis sheet)", !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL],
    ["Login Google (AUTH_GOOGLE_ID / SECRET)", googleAuthEnabled()],
    ["AUTH_SECRET untuk tanda tangan sesi", !!process.env.AUTH_SECRET],
    ["SHEET_HPP_ID", !!process.env.SHEET_HPP_ID],
    ["SHEET_STAFF_ID", !!process.env.SHEET_STAFF_ID],
    ["SHEET_ACCURATE_ID", !!process.env.SHEET_ACCURATE_ID],
    ["SHEET_SCORING_ID", !!process.env.SHEET_SCORING_ID],
    ["SHEET_PANEL_ID (MNB Control Panel)", !!process.env.SHEET_PANEL_ID],
    ["SHEETS_WRITE_ENABLED (tulis estimasi & project)", process.env.SHEETS_WRITE_ENABLED === "true"],
    ["REVALIDATE_TOKEN (Apps Script → website)", !!process.env.REVALIDATE_TOKEN],
  ] as const;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {[...status, { key: "panel" as const, mode: panel.mode, fetchedAt: new Date().toISOString(), error: panel.error }].map((s) => (
          <div key={s.key} className="tile p-5">
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--c-${s.key})` }} /><span className="text-[13.5px] font-semibold">{SOURCES[s.key].short}</span></div>
            <div className="mt-3"><StatusPill tone={s.mode === "live" ? "good" : s.mode === "error" ? "bad" : "muted"}>{s.mode.toUpperCase()}</StatusPill></div>
            <p className="mt-2 text-[12px] leading-relaxed text-ink-2">{SOURCES[s.key].role}</p>
            <p className="num mt-2 text-[11.5px] text-ink-3">{counts[s.key] ?? `${panel.users.length} pengguna · ${panel.approvals.length} pengajuan · ${panel.logs.length} log`}</p>
            <p className="mt-2 font-mono text-[10.5px] text-ink-3">Sheet: {SOURCES[s.key].sheets.join(", ")}</p>
            {s.error && <p className="mt-2 text-[11.5px] text-bad">{s.error}</p>}
            {superadmin && isLive(s.key) && sheetUrl(s.key) && (
              <a href={sheetUrl(s.key)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-accent-fg hover:underline">Buka spreadsheet <ExternalLink className="h-3 w-3" /></a>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Tile className="lg:col-span-8" no="Aliran data" title="Bagaimana ke-4 spreadsheet saling mengalir" action={<ResyncButton />}>
          <IntegrationMap
            counts={{ hpp: job.jobs.length, staff: staff.published.length, accurate: mat.materials.length, scoring: sc.clients.length }}
            modes={{ hpp: job.status.mode, staff: staff.status.mode, accurate: mat.status.mode, scoring: sc.status.mode }}
          />
          <ul className="mt-4 grid gap-2 text-[12.5px] text-ink-2 sm:grid-cols-2">
            <li className="rounded-2xl bg-surface-2 p-3"><b className="text-ink">Baca:</b> server membaca sheet lewat Google Sheets API (service account), disimpan di cache 5 menit, lalu disaring per level akses.</li>
            <li className="rounded-2xl bg-surface-2 p-3"><b className="text-ink">Tulis:</b> simpan estimasi → ARSIP ESTIMASI, input project → DATA PROJECT, pengguna/akses/persetujuan/log → MNB Control Panel.</li>
            <li className="rounded-2xl bg-surface-2 p-3"><b className="text-ink">Segar seketika:</b> Apps Script memanggil <code className="font-mono">/api/revalidate</code> setelah sinkron Accurate atau terbit harga.</li>
            <li className="rounded-2xl bg-surface-2 p-3"><b className="text-ink">Rahasia:</b> HPP, harga beli & vendor tidak pernah dikirim ke browser level Staff/Komersil.</li>
          </ul>
        </Tile>
        {superadmin && (
          <Tile className="lg:col-span-4" no="Checklist pemasangan" title="Status environment">
            <ul className="space-y-2">
              {env.map(([k, ok]) => (
                <li key={k} className="flex items-start gap-2 text-[12.5px]">
                  {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" /> : <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />}
                  <span className={ok ? "" : "text-ink-3"}>{k}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11.5px] text-ink-3">Nilai rahasia tidak pernah ditampilkan, hanya status terpasang atau belum. Panduan lengkap di README.</p>
          </Tile>
        )}
      </div>
    </>
  );
}

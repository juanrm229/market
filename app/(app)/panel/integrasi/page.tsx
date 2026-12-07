import { Suspense } from "react";
import { Icon } from "@/components/icons/Icon";
import { Guard, PageSkeleton } from "@/components/Guard";
import { Chip, Plate } from "@/components/ui/kit";
import { accurateConfig } from "@/lib/accurate";
import { googleAuthEnabled } from "@/lib/auth";
import { SOURCES, isLive, sheetUrl } from "@/lib/google";
import { fmt } from "@/lib/format";
import { getEngine } from "@/lib/hpp/engine";
import { getStoreData } from "@/lib/hpp/store";
import { IntegrationActions } from "./ResyncButton";

export const metadata = { title: "Integrasi" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="panel.integrasi">{(v) => <I superadmin={v.role === "SUPERADMIN"} />}</Guard>
    </Suspense>
  );
}

async function I({ superadmin }: { superadmin: boolean }) {
  const [eng, store] = await Promise.all([getEngine(), getStoreData()]);
  const acc = accurateConfig();
  const cards = [
    { key: "hpp" as const, mode: eng.mode, error: eng.error, info: eng.stats ? `${eng.stats.sheets} sheet · ${fmt.n(eng.stats.cells)} sel · dimuat ${(eng.stats.ms / 1000).toFixed(1)} dtk` : "data demo" },
    { key: "accurate" as const, mode: acc ? (store.accurate.length ? "live" : "demo") : "demo", error: undefined, info: acc ? `${store.accurate.length} harga tersimpan dari API` : "token API belum diisi" },
    { key: "panel" as const, mode: store.mode, error: store.error, info: `${store.periods.length} periode · ${store.params.length} override parameter · ${store.resources.length} override consumable` },
  ];
  const env = [
    ["Service account Google (baca/tulis sheet)", !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL],
    ["Login Google (AUTH_GOOGLE_ID / SECRET)", googleAuthEnabled()],
    ["AUTH_SECRET untuk tanda tangan sesi", !!process.env.AUTH_SECRET],
    ["SHEET_HPP_ID (Kalkulator HPP)", !!process.env.SHEET_HPP_ID],
    ["SHEET_ACCURATE_ID (Accurate Live, cadangan)", !!process.env.SHEET_ACCURATE_ID],
    ["SHEET_PANEL_ID (MNB Control Panel)", !!process.env.SHEET_PANEL_ID],
    ["ACCURATE_API_TOKEN + ACCURATE_SIGNATURE_SECRET", !!acc],
    ["CRON_SECRET (tarikan Accurate terjadwal)", !!process.env.CRON_SECRET],
  ] as const;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {cards.map((s) => (
          <Plate key={s.key} no={s.key.toUpperCase()} title={SOURCES[s.key].short} action={<Chip tone={s.mode === "live" ? "good" : s.mode === "error" ? "bad" : undefined}>{s.mode}</Chip>}>
            <p className="text-[12.5px] leading-relaxed text-ink-2">{SOURCES[s.key].role}</p>
            <p className="mono num mt-2 text-[11.5px] text-ink-3">{s.info}</p>
            {s.error && <p className="mt-2 text-[11.5px] text-bad">{s.error}</p>}
            {superadmin && isLive(s.key) && sheetUrl(s.key) && (
              <a href={sheetUrl(s.key)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">Buka spreadsheet <Icon name="external" size={12} /></a>
            )}
          </Plate>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Plate no="Aliran data" title="Dari sheet & Accurate ke harga acuan" action={null}>
          <ol className="space-y-3 text-[13px] text-ink-2">
            <li><b className="text-ink">1 · Kalkulator HPP</b> dibaca sebagai master rumus: situs memuat seluruh sheet terkait dan menghitung ulang rumusnya sendiri (hasil sama dengan Sheets).</li>
            <li><b className="text-ink">2 · Accurate API</b> menarik harga faktur pembelian terbaru per consumable → menimpa kolom harga material saat dihitung.</li>
            <li><b className="text-ink">3 · Parameter & consumable</b> yang diubah Komersil/Lead disimpan sebagai override di Control Panel — Kalkulator HPP tidak diubah.</li>
            <li><b className="text-ink">4 · Terbitkan</b>: Lead membekukan hasil hitung sebagai periode harga; Staff hanya melihat periode itu.</li>
          </ol>
          <div className="mt-4"><IntegrationActions canTest={superadmin || !!acc} /></div>
        </Plate>
        {superadmin && (
          <Plate no="Pemasangan" title="Status environment">
            <ul className="space-y-2">
              {env.map(([k, ok]) => (
                <li key={k} className="flex items-start gap-2 text-[12.5px]">
                  <Icon name={ok ? "check" : "minus"} size={16} className={`mt-0.5 shrink-0 ${ok ? "text-good" : "text-ink-3"}`} />
                  <span className={ok ? "" : "text-ink-3"}>{k}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11.5px] text-ink-3">Nilai rahasia tidak pernah ditampilkan — hanya terpasang atau belum.</p>
          </Plate>
        )}
      </div>
    </>
  );
}

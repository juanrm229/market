export function PanelModeBanner({ mode, error }: { mode: string; error?: string }) {
  if (mode === "live") return null;
  return (
    <div className="mb-4 rounded-2xl border border-[color-mix(in_oklab,var(--warn)_40%,transparent)] bg-[color-mix(in_oklab,var(--warn)_8%,transparent)] px-4 py-3 text-[12.5px] text-ink-2">
      <b style={{ color: "var(--warn)" }}>{mode === "error" ? "▲ GAGAL MEMBACA PANEL" : "▲ PANEL DEMO"}</b>{" "}
      {mode === "error" ? `Sheet MNB Control Panel tidak terbaca: ${error}` : "Perubahan disimpan di memori server (hilang saat restart). Isi SHEET_PANEL_ID agar tersimpan di Google Sheet “MNB Control Panel”."}
    </div>
  );
}

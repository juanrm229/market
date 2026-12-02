import "server-only";
import type { Perm, Viewer } from "./rbac";
import type { Project } from "./types";
import type { YardShip } from "@/components/YardMap";

/** Flag sederhana (serializable) agar konten "use cache" dapat dikunci per kombinasi hak akses. */
export function flags(v: Viewer) {
  const f = (p: Perm) => v.perms.includes(p);
  return {
    beli: f("material.beli"),
    jual: f("material.jual"),
    hpp: f("harga.hpp"),
    hargaJual: f("harga.jual"),
    klien: f("klien.lihat"),
    pipeline: f("pipeline.lihat"),
    arsipSemua: f("arsip.semua"),
    estimasiHpp: f("estimasi.hpp"),
    putuskan: f("approval.putuskan"),
    input: f("project.input"),
  };
}
export type Flags = ReturnType<typeof flags>;

/** Kapal yang sedang di dock / sandar hari ini (dari DATA PROJECT). */
export function yardShips(projects: Project[], today: string, withClient: boolean): YardShip[] {
  const t = Date.parse(today);
  const out: YardShip[] = [];
  projects.forEach((p) => {
    const naik = p.naikDock ? Date.parse(p.naikDock) : NaN;
    const turun = p.turunDock ? Date.parse(p.turunDock) : NaN;
    const fin = p.finish ? Date.parse(p.finish) : turun;
    if (Number.isNaN(naik)) return;
    const total = Math.max(1, Math.round(((Number.isNaN(turun) ? naik + (p.durasiPlan ?? 21) * 864e5 : turun) - naik) / 864e5));
    const hari = Math.round((t - naik) / 864e5) + 1;
    let status: YardShip["status"] | null = null;
    if (t >= naik && (Number.isNaN(turun) ? hari <= total : t <= turun)) status = "dock";
    else if (!Number.isNaN(turun) && t > turun && t <= fin) status = "sandar";
    if (!status) return;
    out.push({ kapal: p.kapal, jenis: p.jenisKapal, owner: withClient ? p.client : undefined, nilai: withClient ? p.nilai : undefined, hari: Math.min(hari, total), total, status });
  });
  return out.sort((a, b) => b.hari / b.total - a.hari / a.total);
}

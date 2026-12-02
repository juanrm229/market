/* Agregasi lintas sheet — fungsi murni, dihitung di server. */
import type { ClientScore, Job, Material, PipelineShip, Project, Purchase } from "./types";

const DAY = 86400000;
export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function materialStats(materials: Material[], today = Date.now()) {
  const recent = materials.filter((m) => m.tgl && today - Date.parse(m.tgl) <= 30 * DAY && m.perubahan !== null);
  const naik = recent.filter((m) => (m.perubahan ?? 0) > 0);
  const turun = recent.filter((m) => (m.perubahan ?? 0) < 0);
  const ages = materials.map((m) => m.umurHari ?? (m.tgl ? (today - Date.parse(m.tgl)) / DAY : 9999));
  return {
    total: materials.length,
    accurate: materials.filter((m) => m.sumber === "Accurate").length,
    naik: naik.sort((a, b) => (b.perubahan ?? 0) - (a.perubahan ?? 0)),
    turun: turun.sort((a, b) => (a.perubahan ?? 0) - (b.perubahan ?? 0)),
    medianNaik: median(naik.map((m) => m.perubahan!)),
    medianTurun: median(turun.map((m) => m.perubahan!)),
    segar: ages.filter((a) => a <= 90).length,
    cek: ages.filter((a) => a > 90 && a <= 365).length,
    lama: ages.filter((a) => a > 365).length,
    ageBuckets: [
      { b: "≤30 hr", n: ages.filter((a) => a <= 30).length },
      { b: "31–90", n: ages.filter((a) => a > 30 && a <= 90).length },
      { b: "91–180", n: ages.filter((a) => a > 90 && a <= 180).length },
      { b: "181–365", n: ages.filter((a) => a > 180 && a <= 365).length },
      { b: "1–2 th", n: ages.filter((a) => a > 365 && a <= 730).length },
      { b: ">2 th", n: ages.filter((a) => a > 730).length },
    ],
  };
}

/** Jumlah perubahan harga per bulan (naik vs turun) dari riwayat faktur. */
export function monthlyChanges(purchases: Purchase[], months = 12) {
  const byItem = new Map<string, Purchase[]>();
  [...purchases].sort((a, b) => a.tgl.localeCompare(b.tgl)).forEach((p) => {
    const k = `${p.kode}|${p.satuan}`;
    byItem.set(k, [...(byItem.get(k) ?? []), p]);
  });
  const agg = new Map<string, { naik: number; turun: number; beli: number }>();
  byItem.forEach((list) => {
    for (let i = 0; i < list.length; i++) {
      const ym = list[i].tgl.slice(0, 7);
      const a = agg.get(ym) ?? { naik: 0, turun: 0, beli: 0 };
      a.beli += list[i].total;
      if (i > 0 && list[i].harga !== list[i - 1].harga) {
        if (list[i].harga > list[i - 1].harga) a.naik++;
        else a.turun++;
      }
      agg.set(ym, a);
    }
  });
  return lastMonths(months).map((ym) => ({ ym, ...(agg.get(ym) ?? { naik: 0, turun: 0, beli: 0 }) }));
}

export function lastMonths(n: number, from = new Date()) {
  const out: string[] = [];
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d);
    x.setUTCMonth(d.getUTCMonth() - i);
    out.push(x.toISOString().slice(0, 7));
  }
  return out;
}

export function categoryRises(materials: Material[]) {
  const m = new Map<string, { naik: number; total: number }>();
  materials.forEach((x) => {
    const a = m.get(x.kategori) ?? { naik: 0, total: 0 };
    a.total++;
    if ((x.perubahan ?? 0) > 0) a.naik++;
    m.set(x.kategori, a);
  });
  return [...m.entries()].map(([kategori, v]) => ({ kategori, ...v })).sort((a, b) => b.naik - a.naik);
}

export function projectMonthly(projects: Project[], months = 36) {
  const agg = new Map<string, { nilai: number; n: number }>();
  projects.forEach((p) => {
    const ym = (p.tglAcuan ?? "").slice(0, 7);
    if (!ym) return;
    const a = agg.get(ym) ?? { nilai: 0, n: 0 };
    a.nilai += p.nilai;
    a.n++;
    agg.set(ym, a);
  });
  return lastMonths(months).map((ym) => ({ ym, ...(agg.get(ym) ?? { nilai: 0, n: 0 }) }));
}

export function yearly(projects: Project[]) {
  const m = new Map<number, { n: number; nilai: number; clients: Set<string>; margins: number[] }>();
  projects.forEach((p) => {
    const y = p.tahun ?? (p.tglAcuan ? Number(p.tglAcuan.slice(0, 4)) : null);
    if (!y) return;
    const a = m.get(y) ?? { n: 0, nilai: 0, clients: new Set(), margins: [] };
    a.n++;
    a.nilai += p.nilai;
    a.clients.add(p.client);
    if (p.margin !== null) a.margins.push(p.margin);
    m.set(y, a);
  });
  return [...m.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([tahun, v], i, arr) => ({
      tahun,
      n: v.n,
      nilai: v.nilai,
      clients: v.clients.size,
      margin: v.margins.length ? v.margins.reduce((s, x) => s + x, 0) / v.margins.length : null,
      yoy: i > 0 && arr[i - 1][1].nilai ? v.nilai / arr[i - 1][1].nilai - 1 : null,
    }));
}

export function scoringSummary(clients: ClientScore[], projects: Project[], pipeline: PipelineShip[]) {
  const total = projects.reduce((s, p) => s + p.nilai, 0);
  const levels = ["STRATEGIC", "PREFERRED", "REGULAR", "HIGH RISK"].map((l) => {
    const cs = clients.filter((c) => c.level === l);
    return { level: l, n: cs.length, nilai: cs.reduce((s, c) => s + c.totalNilai, 0) };
  });
  const segMap = new Map<string, { n: number; nilai: number }>();
  clients.forEach((c) => {
    const a = segMap.get(c.segmen || "—") ?? { n: 0, nilai: 0 };
    a.n++;
    a.nilai += c.totalNilai;
    segMap.set(c.segmen || "—", a);
  });
  const sortedByValue = [...clients].sort((a, b) => b.totalNilai - a.totalNilai);
  const top20 = sortedByValue.slice(0, Math.max(1, Math.round(clients.length * 0.2)));
  const pipe90 = pipeline.filter((p) => p.sisaHari <= 90 && p.sisaHari >= -365);
  return {
    total,
    nClients: clients.length,
    nProjects: projects.length,
    avgScore: clients.length ? clients.reduce((s, c) => s + c.final, 0) / clients.length : 0,
    repeat: clients.filter((c) => c.jumlahProject >= 2).length,
    levels,
    segments: [...segMap.entries()].map(([segmen, v]) => ({ segmen, ...v })).sort((a, b) => b.nilai - a.nilai),
    top20Share: total ? top20.reduce((s, c) => s + c.totalNilai, 0) / total : 0,
    biggest: sortedByValue[0],
    lewat: pipeline.filter((p) => p.prioritas === "lewat" && p.sisaHari >= -365),
    due90: pipeline.filter((p) => p.prioritas === "90"),
    due180: pipeline.filter((p) => p.prioritas === "180"),
    potensi90: pipe90.reduce((s, p) => s + p.nilaiTerakhir, 0),
    potensi180: pipeline.filter((p) => p.sisaHari <= 180 && p.sisaHari >= -365).reduce((s, p) => s + p.nilaiTerakhir, 0),
    lateClients: clients.filter((c) => (c.telatBayar ?? 0) > 21).length,
    passive: clients.filter((c) => (c.hariSejak ?? 0) > 365).length,
    active12: clients.filter((c) => (c.hariSejak ?? 9999) <= 365).length,
  };
}

export function jobStats(jobs: Job[]) {
  const cats = new Map<string, number>();
  jobs.forEach((j) => cats.set(j.kategori, (cats.get(j.kategori) ?? 0) + 1));
  const markups = jobs.map((j) => j.markup).filter((m): m is number => m !== null);
  return {
    total: jobs.length,
    categories: [...cats.entries()].map(([kategori, n]) => ({ kategori, n })).sort((a, b) => b.n - a.n),
    pasar: jobs.filter((j) => /pasar|PASS/i.test(j.status)).length,
    tinjau: jobs.filter((j) => /tinjau/i.test(j.status)).length,
    naik: jobs.filter((j) => (j.deltaHpp ?? 0) > 0.0005).length,
    turun: jobs.filter((j) => (j.deltaHpp ?? 0) < -0.0005).length,
    medianMarkup: median(markups),
    thin: jobs.filter((j) => j.markup !== null && j.markup < 0.15).length,
  };
}

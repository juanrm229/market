/* Mesin skor client — versi TypeScript dari tab CLIENT SCORING + PARAMETER.
   Di mode LIVE hasil dibaca langsung dari sheet; fungsi ini dipakai untuk mode demo
   dan simulator "what-if" di halaman Client 360. */
import type { ClientScore, PipelineShip, Project } from "../types";
import { addMonths, daysBetween, slugify } from "../parse.ts";

export const LEVELS = [
  { level: "STRATEGIC", min: 4.0, strict: true, color: "var(--c-strategic)", treat: "Priority service & dedicated account manager, ToP fleksibel, prioritas slot docking, minta referral." },
  { level: "PREFERRED", min: 3.0, strict: false, color: "var(--c-preferred)", treat: "Standard+ service, follow-up rutin, ToP standar dengan fleksibilitas, dorong naik ke Strategic." },
  { level: "REGULAR", min: 2.0, strict: false, color: "var(--c-regular)", treat: "Standard service, ToP standar, monitoring berkala, tetapkan target perbaikan." },
  { level: "HIGH RISK", min: -Infinity, strict: false, color: "var(--c-risk)", treat: "Extra monitoring, wajib DP / payment guarantee, limit kredit, approval supervisor untuk project baru." },
] as const;

export function levelOf(score: number) {
  for (const l of LEVELS) if (l.strict ? score > l.min : score >= l.min) return l;
  return LEVELS[3];
}

/** Skor 1–5 berdasarkan ambang [s5, s4, s3, s2]. higher = makin tinggi makin baik. */
export function band(v: number | null, t: [number, number, number, number], higher: boolean, empty = 3): number {
  if (v === null || Number.isNaN(v)) return empty;
  if (higher) return v >= t[0] ? 5 : v >= t[1] ? 4 : v >= t[2] ? 3 : v >= t[3] ? 2 : 1;
  return v <= t[0] ? 5 : v <= t[1] ? 4 : v <= t[2] ? 3 : v <= t[3] ? 2 : 1;
}

const TOP_SCORE: Record<string, number> = {
  "DP 50%, Final sebelum kapal keluar": 5,
  "DP 30%, Progress 40%, Final 30% sebelum kapal keluar": 4,
  "DP 0%, Final 100% sebelum kapal keluar": 3,
  "DP 30%, Progress 40%, Final 30% (30 hari setelah keluar)": 2,
  "DP 50%, Final 50% (30 hari setelah keluar)": 1,
};
const PIC_SCORE: Record<string, number> = { SB: 5, B: 4, C: 3, K: 2, KS: 1 };

export interface ScoreInputs {
  tipe: "NEW" | "REPEATED";
  avgNilai: number;
  fleet: number | null;
  top: string;
  legal: number;
  background: number;
  dokTek: number;
  decision: number | null;
  kontribusi: number;
  margin: number | null;
  telat: number | null;
  revisi: number | null;
  tagih: number | null;
  cancel: number | null;
  schedule: number | null;
  qc: number | null;
  intervensi: number | null;
  pic: string;
  claim: number | null;
  lama: number;
  referral: boolean;
}

export function computeScore(x: ScoreInputs) {
  const sNilai = band(x.avgNilai, [3e9, 2e9, 1e9, 5e8], true);
  const sFleet = band(x.fleet, [21, 15, 10, 5], true, 1);
  const sTop = TOP_SCORE[x.top] ?? 3;
  const sDecision = band(x.decision, [2, 5, 7, 14], false);
  const commercial = sNilai * 0.4 + sFleet * 0.2 + sTop * 0.4;
  const credibility = x.legal * 0.5 + x.background * 0.5;
  const technical = x.dokTek * 0.5 + sDecision * 0.5;
  const skorNew = commercial * 0.5 + credibility * 0.3 + technical * 0.2;

  const sOmset = band(x.kontribusi, [15, 10, 5, 1], true);
  const sMargin = band(x.margin, [30, 25, 20, 15], true);
  const sBayar = band(x.telat, [0, 7, 14, 21], false);
  const sRevisi = band(x.revisi, [0, 2, 4, 6], false);
  const sTagih = band(x.tagih, [1, 2, 3, 4], false);
  const sCancel = band(x.cancel, [1, 2, 3, 4], false);
  const sSched = band(x.schedule, [-3, -1, 0, 3], false);
  const sQc = band(x.qc, [0, 1, 2, 3], false);
  const sInterv = band(x.intervensi, [0, 1, 2, 3], false);
  const sPic = PIC_SCORE[x.pic] ?? 3;
  const sClaim = band(x.claim, [0, 1, 2, 3], false);
  const sLama = band(x.lama, [4, 3, 2, 1], true);
  const sRef = x.referral ? 5 : 1;
  const revenue = sOmset * 0.5 + sMargin * 0.5;
  const payment = sBayar * 0.5 + sRevisi * 0.3 + sTagih * 0.2;
  const operational = sCancel * 0.3 + sSched * 0.3 + sQc * 0.2 + sInterv * 0.2;
  const relationship = sPic * 0.5 + sClaim * 0.5;
  const value = sLama * 0.4 + sFleet * 0.4 + sRef * 0.2;
  const skorRepeated = revenue * 0.3 + payment * 0.3 + operational * 0.15 + relationship * 0.15 + value * 0.1;
  const final = x.tipe === "REPEATED" ? skorRepeated : skorNew;
  return { commercial, credibility, technical, skorNew, revenue, payment, operational, relationship, value, skorRepeated, final };
}

const quint = (vals: number[], v: number) => {
  const sorted = [...vals].sort((a, b) => a - b);
  const idx = sorted.findIndex((x) => x >= v);
  return Math.min(5, Math.max(1, Math.ceil(((idx < 0 ? sorted.length : idx + 1) / sorted.length) * 5)));
};

function segmentOf(r: number, f: number, m: number, days: number) {
  if (days > 730) return "💤 Tidak Aktif";
  if (r >= 4 && f >= 4 && m >= 4) return "🏆 Champions";
  if (f >= 4 && r >= 3) return "💎 Loyal";
  if (m >= 4 && r <= 2) return "⚠️ Berisiko Hilang";
  if (m >= 4) return "💰 Big Spender";
  if (r >= 4 && f <= 2) return "🌱 Pendatang Baru";
  if (r <= 2 && f >= 2) return "⚠️ Berisiko Hilang";
  return "🔎 Perlu Perhatian";
}

/** Hitung tabel CLIENT SCORING dari DATA PROJECT (dipakai mode demo). */
export function scoreClients(projects: Project[], today: string): ClientScore[] {
  const by = new Map<string, Project[]>();
  projects.forEach((p) => by.set(p.client, [...(by.get(p.client) ?? []), p]));
  const totalAll = projects.reduce((s, p) => s + p.nilai, 0) || 1;
  const rows = [...by.entries()].map(([client, ps]) => {
    const dates = ps.map((p) => p.tglAcuan).filter(Boolean).sort() as string[];
    const total = ps.reduce((s, p) => s + p.nilai, 0);
    const margins = ps.map((p) => p.margin).filter((m): m is number => m !== null);
    const telats = ps.map((p) => p.telatBayar).filter((m): m is number => m !== null);
    const first = dates[0] ?? null;
    const last = dates[dates.length - 1] ?? null;
    const lama = first ? Math.max(1, Math.ceil(daysBetween(first, today) / 365)) : 1;
    const tipe = (ps.length >= 2 ? "REPEATED" : "NEW") as "NEW" | "REPEATED";
    const margin = margins.length ? margins.reduce((a, b) => a + b, 0) / margins.length : null;
    const telat = telats.length ? telats.reduce((a, b) => a + b, 0) / telats.length : null;
    const fleet = ps.find((p) => p.fleet !== null)?.fleet ?? null;
    const kontribusi = (total / totalAll) * 100;
    const picCounts = ps.map((p) => p.survey).filter(Boolean);
    const sc = computeScore({
      tipe, avgNilai: total / ps.length, fleet, top: ps[ps.length - 1].top, legal: 3, background: 3, dokTek: 5, decision: null,
      kontribusi, margin, telat, revisi: 0, tagih: 1, cancel: 0, schedule: 0, qc: 0, intervensi: (client.length % 3), pic: picCounts[picCounts.length - 1] ?? "C",
      claim: 0, lama, referral: false,
    });
    return {
      client, slug: slugify(client), tipe, jumlahProject: ps.length, totalNilai: total, first, last, lama, fleet, kontribusi, margin, telatBayar: telat,
      ...sc, level: levelOf(sc.final).level, rank: 0, hariSejak: last ? daysBetween(last, today) : null, r: 0, f: 0, m: 0, segmen: "", rekomendasi: levelOf(sc.final).treat, alert: "",
    } satisfies ClientScore;
  });
  const recency = rows.map((r) => -(r.hariSejak ?? 9999));
  const freq = rows.map((r) => r.jumlahProject);
  const mon = rows.map((r) => r.totalNilai);
  rows.forEach((r) => {
    r.r = quint(recency, -(r.hariSejak ?? 9999));
    r.f = quint(freq, r.jumlahProject);
    r.m = quint(mon, r.totalNilai);
    r.segmen = segmentOf(r.r, r.f, r.m, r.hariSejak ?? 9999);
    const alerts: string[] = [];
    if ((r.telatBayar ?? 0) > 21) alerts.push(`💸 Telat bayar ${Math.round(r.telatBayar!)} hr`);
    if ((r.hariSejak ?? 0) > 365) alerts.push(`💤 ${Math.round((r.hariSejak ?? 0) / 30.4)} bln tanpa project`);
    if ((r.margin ?? 100) < 15) alerts.push("📉 Margin rendah");
    r.alert = alerts.join("; ");
  });
  rows.sort((a, b) => b.final - a.final);
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

/** Prediksi docking per kapal (tab PIPELINE DOCKING). */
export function buildPipeline(
  projects: Project[],
  clients: ClientScore[],
  today: string,
  opts = { defaultInterval: 24, minInterval: 6, maxInterval: 60, p1: 90, p2: 180 },
): PipelineShip[] {
  const levelMap = new Map(clients.map((c) => [c.client, c]));
  const ships = new Map<string, Project[]>();
  projects.forEach((p) => {
    const k = p.kodeKapal || p.kapal.replace(/[^A-Z0-9]/gi, "").toUpperCase();
    if (!k) return;
    ships.set(k, [...(ships.get(k) ?? []), p]);
  });
  const out: PipelineShip[] = [];
  ships.forEach((ps, kode) => {
    const docks = ps
      .map((p) => ({ p, d: p.tglSelesai ?? p.turunDock ?? p.tglAcuan }))
      .filter((x): x is { p: Project; d: string } => !!x.d)
      .sort((a, b) => a.d.localeCompare(b.d));
    if (!docks.length) return;
    const last = docks[docks.length - 1];
    let interval = opts.defaultInterval;
    if (docks.length >= 2) {
      const gaps: number[] = [];
      for (let i = 1; i < docks.length; i++) gaps.push(daysBetween(docks[i - 1].d, docks[i].d) / 30.44);
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      if (avg >= opts.minInterval && avg <= opts.maxInterval) interval = avg;
    }
    const prediksi = addMonths(last.d, interval);
    const sisa = daysBetween(today, prediksi);
    const c = levelMap.get(last.p.client);
    out.push({
      kodeKapal: kode,
      kapal: last.p.kapal,
      client: last.p.client,
      slug: slugify(last.p.client),
      level: c?.level ?? "—",
      jenis: last.p.jenisKapal,
      terakhir: last.d,
      prediksi,
      sisaHari: sisa,
      intervalBulan: Math.round(interval * 10) / 10,
      jumlahDocking: docks.length,
      statusTerakhir: last.p.statusDocking,
      nilaiTerakhir: last.p.nilai,
      prioritas: sisa < 0 ? "lewat" : sisa <= opts.p1 ? "90" : sisa <= opts.p2 ? "180" : "aman",
    });
  });
  return out.sort((a, b) => a.sisaHari - b.sisaHari);
}

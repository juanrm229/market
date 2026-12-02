/* Mesin estimasi docking — port 1:1 dari "W3 DATA WORKLOAD" (bagian C. MESIN HITUNG)
   + struktur "2 RINCIAN BIAYA". Murni fungsi: aman dipakai di server & browser. */
import type { GroupCoef, PublishedPrice, RbMedian, WorkloadModel, CalibrationShip } from "../types";

export const JENIS_KAPAL = [
  { label: "Tugboat (TB)", grup: "TUG", tarif: "TB/SPOB", kelas: "TB" },
  { label: "Tongkang / Barge (BG)", grup: "BARGE", tarif: "TONGKANG", kelas: "BARGE" },
  { label: "Oil Barge (OB)", grup: "BARGE", tarif: "TONGKANG", kelas: "BARGE" },
  { label: "Crane / Split barge (CB)", grup: "BARGE", tarif: "TONGKANG", kelas: "BARGE" },
  { label: "SPOB", grup: "BARGE", tarif: "TB/SPOB", kelas: "BARGE" },
  { label: "LCT", grup: "BARGE", tarif: "TB/SPOB", kelas: "BARGE" },
  { label: "AWB / Accommodation barge", grup: "BARGE", tarif: "TONGKANG", kelas: "BARGE" },
] as const;

export const BLASTING = [
  { label: "Full blast SA 2.0", kode: "BP-04", prod: 112, orang: 3 },
  { label: "Full blast SA 2.5", kode: "BP-05", prod: 67.2, orang: 3 },
  { label: "Sweep / spot blast SA 2.0", kode: "BP-03", prod: 115.5, orang: 3 },
  { label: "Tidak dikerjakan", kode: "", prod: 0, orang: 0 },
] as const;

export const WAKTU = [
  { label: "Normal (jam kerja)", suf: "N" },
  { label: "Lembur malam 16.00-20.00", suf: "M" },
  { label: "Subuh 00.00-08.00", suf: "S" },
  { label: "Hari libur / Minggu", suf: "L" },
] as const;

export const KLASIFIKASI = [
  { label: "Non class", idx: 1 },
  { label: "KI / BKI", idx: 2 },
  { label: "ABS / IACS", idx: 3 },
] as const;

export const KONDISI = ["Baik", "Sedang", "Buruk", "Sangat buruk"] as const;
export const SKENARIO = ["Tanpa volume (harga per kg saja)", "Sesuai kondisi kapal", "Input manual (kg)"] as const;
export const SURVEY = ["Docking tahunan / rutin", "Intermediate survey (IS)", "Special survey (SS)"] as const;

export const NORMA = [
  { aktivitas: "Sekrap", prod: 300, orang: 4 },
  { aktivitas: "Cuci air tawar", prod: 800, orang: 2 },
  { aktivitas: "Cat bottom 3 lapis", prod: 166.67, orang: 3 },
  { aktivitas: "Cat topside / bulwark / deck", prod: 250, orang: 3 },
];

export interface EstimateInput {
  namaKapal: string;
  owner: string;
  jenis: (typeof JENIS_KAPAL)[number]["label"];
  L: number;
  B: number;
  D: number;
  klasifikasi: (typeof KLASIFIKASI)[number]["label"];
  survey: (typeof SURVEY)[number];
  kondisi: (typeof KONDISI)[number];
  waktu: (typeof WAKTU)[number]["label"];
  blastBawah: (typeof BLASTING)[number]["label"];
  blastAtas: (typeof BLASTING)[number]["label"];
  catOleh: "Owner" | "Galangan";
  sekrap: boolean;
  cuci: boolean;
  deck: boolean;
  bulwarkPanjang: number | null;
  bulwarkTinggi: number | null;
  bulwarkSisi: 1 | 2;
  skenario: (typeof SKENARIO)[number];
  replatingManual: number | null;
  hariDock: number | null;
  hariSandar: number | null;
  regu: number;
  basis: "Standar RB (disarankan)" | "Geometris (luas riil)";
  surveyBottom: number | null;
  surveyTopside: number | null;
  surveyDeck: number | null;
  catBottom: boolean;
  catAtas: boolean;
  porsiBlastBawah: number; // 0–1
  porsiBlastAtas: number;
  porsiCat: number;
  extra: { kode: string; volume: number }[];
}

export const DEFAULT_INPUT: EstimateInput = {
  namaKapal: "KAPAL BARU",
  owner: "",
  jenis: "Tugboat (TB)",
  L: 26,
  B: 8,
  D: 3.6,
  klasifikasi: "Non class",
  survey: "Docking tahunan / rutin",
  kondisi: "Sedang",
  waktu: "Normal (jam kerja)",
  blastBawah: "Full blast SA 2.0",
  blastAtas: "Full blast SA 2.0",
  catOleh: "Owner",
  sekrap: true,
  cuci: true,
  deck: false,
  bulwarkPanjang: null,
  bulwarkTinggi: null,
  bulwarkSisi: 1,
  skenario: "Tanpa volume (harga per kg saja)",
  replatingManual: null,
  hariDock: null,
  hariSandar: null,
  regu: 2,
  basis: "Standar RB (disarankan)",
  surveyBottom: null,
  surveyTopside: null,
  surveyDeck: null,
  catBottom: true,
  catAtas: true,
  porsiBlastBawah: 1,
  porsiBlastAtas: 1,
  porsiCat: 1,
  extra: [],
};

export interface Line {
  seksi: "I. Pelayanan umum" | "II. Perawatan lambung" | "III. Replating" | "IV. Pekerjaan lain";
  no: string;
  uraian: string;
  volume: number;
  satuan: string;
  kode: string;
  acuan: number;
  minimum: number;
  jumlahAcuan: number;
  jumlahMinimum: number;
  medianRb: number | null;
  peringatan: string;
  missing: boolean;
}

export interface EstimateResult {
  grup: "TUG" | "BARGE";
  coef: GroupCoef;
  judul: string;
  cekDimensi: { ok: boolean; pesan: string };
  luas: {
    bottom: { pakai: number; rb: number; geo: number; lo: number; hi: number };
    topside: { pakai: number; rb: number; geo: number; lo: number; hi: number };
    bulwark: { pakai: number; panjang: number; tinggi: number };
    deck: { pakai: number; rb: number };
    sekrap: number;
    cuci: number;
    totalBlasting: { pakai: number; rb: number; geo: number };
  };
  volume: {
    hariDock: number;
    hariLo: number;
    hariHi: number;
    hariSandar: number;
    zinc: number;
    replating: number;
    air: number;
    limbah: number;
    listrik: number;
  };
  skenario: { nama: string; kg: number; nilai: number; total: number; dasar: string }[];
  lines: Line[];
  seksi: { nama: Line["seksi"]; acuan: number; minimum: number }[];
  total: { acuan: number; minimum: number; ppn: number; perM2: number };
  workload: { aktivitas: string; luas: number; hariRegu: number; orangHari: number; norma: string }[];
  workloadTotal: { hariRegu: number; orangHari: number; perRegu: number };
  bahan: { nama: string; qty: number; satuan: string; penyedia: string }[];
  mirip: (CalibrationShip & { jarak: number })[];
}

const r0 = (n: number) => Math.round(n);
const r10 = (n: number) => Math.round(n / 10) * 10;
const r1 = (n: number) => Math.round(n * 10) / 10;
const pos = (n: number | null | undefined) => (n && n > 0 ? n : 0);

export function priceIndex(prices: PublishedPrice[]) {
  const m = new Map<string, PublishedPrice>();
  prices.forEach((p) => m.set(p.kode.toUpperCase(), p));
  return m;
}

export function estimate(
  input: EstimateInput,
  model: WorkloadModel,
  prices: Map<string, PublishedPrice>,
): EstimateResult {
  const jenis = JENIS_KAPAL.find((j) => j.label === input.jenis) ?? JENIS_KAPAL[0];
  const grup = jenis.grup as "TUG" | "BARGE";
  const c = model.coef[grup];
  const { L, B, D } = input;

  // ── Luasan (Formula Lloyd's terkalibrasi)
  const botRb = c.k * L * (B + 2 * c.tau * D);
  const topRb = c.s * D * (L + 0.5 * B);
  const botG = botRb / c.rasioBot;
  const topG = topRb / c.rasioTop;
  const geo = input.basis.startsWith("Geom");
  const bot = pos(input.surveyBottom) || (geo ? botG : botRb);
  const top = pos(input.surveyTopside) || (geo ? topG : topRb);
  const bwLen = pos(input.bulwarkPanjang) || (grup === "TUG" ? 2 * (L + B) : 0);
  const bwHt = pos(input.bulwarkTinggi) || c.bwh;
  const bw = bwLen * bwHt * (input.bulwarkSisi === 2 ? 2 : 1);
  const deckRb = input.deck ? c.N * L * B : 0;
  const deck = input.deck ? pos(input.surveyDeck) || deckRb : 0;
  const sekrap = input.sekrap ? bot : 0;
  const cuci = input.cuci ? bot + top + bw : 0;
  const botB = pos(input.surveyBottom) || botRb; // basis RB (zinc, replating)
  const topB = pos(input.surveyTopside) || topRb;

  // ── Volume lain
  const zinc = r0(c.zincA + c.zincB * botB);
  const kg = { P25: r10(c.p25 * botB), P50: r10(c.p50 * botB), P75: r10(c.p75 * botB), P90: r10(c.p90 * botB) };
  const kondIdx = KONDISI.indexOf(input.kondisi);
  const kgKond = [kg.P25, kg.P50, kg.P75, kg.P90][kondIdx >= 0 ? kondIdx : 1];
  const replating = input.skenario.startsWith("Tanpa") ? 0 : input.skenario.startsWith("Sesuai") ? kgKond : pos(input.replatingManual);
  const hariAuto = r0(c.hariDasar + (c.hariPerTon * replating) / 1000);
  const hariDock = pos(input.hariDock) || hariAuto;
  const hariLo = Math.max(3, r0(hariAuto - c.dLo));
  const hariHi = r0(hariAuto + c.dHi);
  const hariSandar = input.hariSandar !== null && input.hariSandar !== undefined && !Number.isNaN(input.hariSandar) ? input.hariSandar : c.sandar;
  const listrik = hariDock + hariSandar;
  const air = r0(c.airPerHari * hariDock);
  const bl1 = BLASTING.find((b) => b.label === input.blastBawah) ?? BLASTING[0];
  const bl2 = BLASTING.find((b) => b.label === input.blastAtas) ?? BLASTING[0];
  const limbah = r1(c.limbahPerM2 * ((bl1.kode ? botB * input.porsiBlastBawah : 0) + (bl2.kode ? (topB + bw + deck) * input.porsiBlastAtas : 0)));

  // ── Kode harga
  const dkCls =
    jenis.kelas === "TB" ? "DK-TB" : L / 0.3048 >= 280 ? "DK-300" : L / 0.3048 >= 260 ? "DK-270" : L / 0.3048 >= 240 ? "DK-250" : "DK-230";
  const suf = (WAKTU.find((w) => w.label === input.waktu) ?? WAKTU[0]).suf;
  const klasIdx = (KLASIFIKASI.find((k) => k.label === input.klasifikasi) ?? KLASIFIKASI[0]).idx;
  const rpKode = `RP-0${(jenis.tarif === "TONGKANG" ? 0 : 3) + klasIdx}`;
  const catBot = input.catOleh === "Galangan" ? "BP-09" : "BP-07";
  const catTop = input.catOleh === "Galangan" ? "BP-10" : "BP-08";
  const aaKode = grup === "TUG" ? "AA-TB" : "AA-BG";
  const rbCol = jenis.kelas === "TB" ? "tb" : "tongkang";

  const rbMap = new Map<string, RbMedian>(model.rbMedians.map((m) => [m.kode, m]));
  const lines: Line[] = [];
  const counters: Record<string, number> = {};
  const add = (
    seksi: Line["seksi"],
    uraian: string,
    volume: number,
    satuan: string,
    kode: string,
    pembanding?: string,
  ) => {
    counters[seksi] = (counters[seksi] ?? 0) + 1;
    const no = String.fromCharCode(96 + counters[seksi]);
    let acuan = 0;
    let minimum = 0;
    let missing = false;
    let peringatan = "";
    const rbRef = rbMap.get(pembanding ?? kode);
    const medianRb = rbRef ? rbRef[rbCol] : null;
    if (kode.startsWith("RB-")) {
      acuan = minimum = medianRb ?? 0;
      peringatan = "Harga pasar RB.";
      missing = medianRb === null;
    } else if (kode) {
      const p = prices.get(kode.toUpperCase());
      if (p) {
        acuan = p.acuan;
        minimum = p.minimum;
      } else missing = true;
      if (medianRb && acuan > medianRb * 1.5) peringatan = "Acuan > 1,5x median RB, konfirmasi Lead Marketing.";
    }
    if (!volume || !kode) {
      lines.push({ seksi, no, uraian, volume, satuan, kode, acuan: kode ? acuan : 0, minimum: kode ? minimum : 0, jumlahAcuan: 0, jumlahMinimum: 0, medianRb, peringatan, missing: false });
      return;
    }
    lines.push({ seksi, no, uraian, volume, satuan, kode, acuan, minimum, jumlahAcuan: acuan * volume, jumlahMinimum: minimum * volume, medianRb, peringatan: missing ? "Kode tidak ada di daftar harga terbit." : peringatan, missing });
  };

  const I = "I. Pelayanan umum" as const;
  add(I, `Docking - undocking (${input.waktu})`, 1, "paket", `${dkCls}-${suf}`);
  add(I, "Asistensi tali temali dari darat & persiapan ganjal", 1, "paket", `${dkCls}-A`);
  add(I, "Asistensi dengan mooring boat (naik & turun dock)", 1, "kapal", "LU-68");
  add(I, "Sewa dok selama perbaikan", hariDock, "hari", "RB-DOK");
  add(I, "Sewa tempat sandar (after repair)", hariSandar, "hari", "RB-SANDAR");
  add(I, "Penyambungan listrik darat ke kapal", 1, "paket", "LU-73");
  add(I, "Suplai listrik 16A 380V selama di dock & sandar", listrik, "hari", "LU-72", "RB-LISTRIK");
  add(I, "Disediakan fasilitas MCK untuk ABK", 1, "Ls", "RB-MCK");
  add(I, "Disediakan tempat penampungan sampah", 1, "Ls", "RB-SAMPAH");
  add(I, "Disediakan tempat penyimpanan material / logistik", 1, "Ls", "RB-GUDANG");
  add(I, "Penggunaan alat angkat & angkut selama di dock", 1, "paket", aaKode);
  add(I, "Suplai air tawar", air, "ton", "LU-75", "RB-AIR");
  add(I, "Disediakan tempat penampungan limbah B3", limbah, "ton", "RB-LIMBAH");
  add(I, "Security guard (2 shift)", listrik, "hari", "LU-74", "RB-SECUR");
  add(I, "Safety watchman during drydock", hariDock, "hari", "RB-WATCH");
  add(I, "Penyediaan APAR selama di atas dock", 1, "kapal", "LU-76", "RB-APAR");

  const II = "II. Perawatan lambung" as const;
  const pb = input.porsiBlastBawah;
  const pa = input.porsiBlastAtas;
  const pc = input.porsiCat;
  add(II, "Sekrap bagian bawah air", sekrap, "m2", input.sekrap ? "BP-01" : "");
  add(II, `Sandblasting bottom sampai waterline (${bl1.label})`, bl1.kode ? bot * pb : 0, "m2", bl1.kode);
  add(II, `Sandblasting topside (${bl2.label})`, bl2.kode ? top * pa : 0, "m2", bl2.kode);
  add(II, `Sandblasting bulwark (${bl2.label})`, bl2.kode ? bw * pa : 0, "m2", bw ? bl2.kode : "");
  add(II, `Sandblasting main deck (${bl2.label})`, bl2.kode ? deck * pa : 0, "m2", deck ? bl2.kode : "");
  add(II, "Cuci air tawar (HP water jet)", cuci, "m2", input.cuci ? "BP-02" : "");
  add(II, `Pengecatan bottom (1x primer, 1x sealer, 1x AF) - cat ${input.catOleh.toLowerCase()}`, input.catBottom ? bot * pc : 0, "m2", input.catBottom ? catBot : "");
  add(II, `Pengecatan topside (1x primer, 1x top coat) - cat ${input.catOleh.toLowerCase()}`, input.catAtas ? top * pc : 0, "m2", input.catAtas ? catTop : "");
  add(II, "Pengecatan bulwark (2 lapis)", input.catAtas ? bw * pc : 0, "m2", input.catAtas && bw ? catTop : "");
  add(II, "Pengecatan main deck (2 lapis)", input.catAtas ? deck * pc : 0, "m2", input.catAtas && deck ? catTop : "");
  add(II, "Pengecatan draft mark & nama kapal", 1, "Ls", "RB-DRAFT");
  add(II, "Pemasangan zinc anode (anode dari owner)", zinc, "pcs", "OL-34", "RB-ZINC");

  add("III. Replating", `Replating plat baru ${jenis.tarif} ${input.klasifikasi} - estimasi, final sesuai survey/UT`, replating, "kg", rpKode);

  input.extra.forEach((e) => {
    const p = prices.get(e.kode.toUpperCase());
    add("IV. Pekerjaan lain", p ? `${p.pekerjaan}${p.spesifikasi ? ` — ${p.spesifikasi}` : ""}` : e.kode, e.volume, p?.satuan ?? "", e.kode);
  });

  const seksiNames: Line["seksi"][] = ["I. Pelayanan umum", "II. Perawatan lambung", "III. Replating", "IV. Pekerjaan lain"];
  const seksi = seksiNames.map((nama) => ({
    nama,
    acuan: lines.filter((l) => l.seksi === nama).reduce((s, l) => s + l.jumlahAcuan, 0),
    minimum: lines.filter((l) => l.seksi === nama).reduce((s, l) => s + l.jumlahMinimum, 0),
  }));
  const totalAcuan = seksi.reduce((s, x) => s + x.acuan, 0);
  const totalMin = seksi.reduce((s, x) => s + x.minimum, 0);
  const totalBlast = bot + top + bw + deck;

  // ── Skenario replating
  const rpPrice = prices.get(rpKode)?.acuan ?? 0;
  const base = totalAcuan - seksi[2].acuan;
  const skenario = [
    { nama: "Tanpa volume", kg: 0, dasar: "harga per kg sesuai survey" },
    { nama: "Baik (P25)", kg: kg.P25, dasar: `${c.p25.toFixed(2)} kg/m2 bottom` },
    { nama: "Sedang (P50)", kg: kg.P50, dasar: `${c.p50.toFixed(2)} kg/m2 bottom` },
    { nama: "Buruk (P75)", kg: kg.P75, dasar: `${c.p75.toFixed(2)} kg/m2 bottom` },
    { nama: "Sangat buruk (P90)", kg: kg.P90, dasar: `${c.p90.toFixed(2)} kg/m2 bottom` },
  ].map((s) => ({ ...s, nilai: s.kg * rpPrice, total: base + s.kg * rpPrice }));

  // ── Beban kerja B&P (luas riil × norma)
  const botR = pos(input.surveyBottom) || botG;
  const topR = (pos(input.surveyTopside) || topG) + bw + deck;
  const wl = [
    { aktivitas: "Sekrap", luas: input.sekrap ? botR : 0, prod: NORMA[0].prod, orang: NORMA[0].orang },
    { aktivitas: "Cuci air tawar", luas: input.cuci ? botR + topR : 0, prod: NORMA[1].prod, orang: NORMA[1].orang },
    { aktivitas: "Blasting bawah air", luas: bl1.kode ? botR * pb : 0, prod: bl1.prod, orang: bl1.orang },
    { aktivitas: "Blasting atas air", luas: bl2.kode ? topR * pa : 0, prod: bl2.prod, orang: bl2.orang },
    { aktivitas: "Cat bottom 3 lapis", luas: input.catBottom ? botR * pc : 0, prod: NORMA[2].prod, orang: NORMA[2].orang },
    { aktivitas: "Cat topside / bulwark / deck", luas: input.catAtas ? topR * pc : 0, prod: NORMA[3].prod, orang: NORMA[3].orang },
  ].map((w) => {
    const hariRegu = w.prod ? w.luas / w.prod : 0;
    return { aktivitas: w.aktivitas, luas: w.luas, hariRegu, orangHari: hariRegu * w.orang, norma: `${w.prod.toFixed(1)} m2/regu/hari; ${w.orang} orang` };
  });
  const hariRegu = wl.reduce((s, w) => s + w.hariRegu, 0);
  const orangHari = wl.reduce((s, w) => s + w.orangHari, 0);

  // ── Kebutuhan bahan (norma pakai)
  const blastArea = (bl1.kode ? botR * pb : 0) + (bl2.kode ? topR * pa : 0);
  const penyediaCat = input.catOleh === "Galangan" ? "Galangan" : "Owner";
  const bahan = [
    { nama: "Pasir blasting", qty: blastArea * 1.0, satuan: "sak", penyedia: "Galangan / cek kontrak" },
    { nama: "Elektroda replating", qty: replating * 0.035, satuan: "kg", penyedia: "Galangan / cek kontrak" },
    { nama: "Primer", qty: ((input.catBottom ? botR : 0) + (input.catAtas ? topR : 0)) * pc * 0.2735, satuan: "ltr", penyedia: penyediaCat },
    { nama: "Sealer", qty: (input.catBottom ? botR : 0) * pc * 0.224, satuan: "ltr", penyedia: penyediaCat },
    { nama: "Antifouling", qty: (input.catBottom ? botR : 0) * pc * 0.316, satuan: "ltr", penyedia: penyediaCat },
    { nama: "Topcoat", qty: (input.catAtas ? topR : 0) * pc * 0.18, satuan: "ltr", penyedia: penyediaCat },
  ];
  const catTotal = bahan.slice(2).reduce((s, b) => s + b.qty, 0);
  bahan.push({ nama: "Thinner", qty: catTotal * 0.1212, satuan: "ltr", penyedia: penyediaCat });

  // ── Cek dimensi
  let cek = { ok: true, pesan: "Dimensi dalam rentang data kalibrasi" };
  if (L <= 0 || B <= 0 || D <= 0) cek = { ok: false, pesan: "Isi L, B, D terlebih dahulu" };
  else if (L < c.lMin * 0.85 || L > c.lMax * 1.15)
    cek = { ok: false, pesan: `L di luar rentang data (${c.lMin.toFixed(0)}–${c.lMax.toFixed(0)} m). Hasil ekstrapolasi, cek Maxsurf / gambar.` };
  else if (B / L < 0.15 || B / L > 0.45 || D / B > 0.8) cek = { ok: false, pesan: "Rasio B/L atau D/B tidak lazim. Cek dimensi." };

  // ── 3 proyek termirip
  const mirip = model.calibration
    .filter((s) => s.grup === grup)
    .map((s) => ({ ...s, jarak: Math.sqrt(((s.L - L) / L) ** 2 + ((s.B - B) / B) ** 2 + ((s.D - D) / D) ** 2) }))
    .sort((a, b) => a.jarak - b.jarak)
    .slice(0, 3);

  return {
    grup,
    coef: c,
    judul: `${input.namaKapal || "KAPAL BARU"}  |  ${input.jenis}  |  ${L.toFixed(1)} x ${B.toFixed(1)} x ${D.toFixed(2)} m`,
    cekDimensi: cek,
    luas: {
      bottom: { pakai: bot, rb: botRb, geo: botG, lo: bot * (1 - c.mape), hi: bot * (1 + c.mape) },
      topside: { pakai: top, rb: topRb, geo: topG, lo: top * (1 - c.mapeTop), hi: top * (1 + c.mapeTop) },
      bulwark: { pakai: bw, panjang: bwLen, tinggi: bwHt },
      deck: { pakai: deck, rb: deckRb },
      sekrap,
      cuci,
      totalBlasting: { pakai: totalBlast, rb: botRb + topRb + bw + deckRb, geo: botG + topG + bw + deck },
    },
    volume: { hariDock, hariLo, hariHi, hariSandar, zinc, replating, air, limbah, listrik },
    skenario,
    lines,
    seksi,
    total: { acuan: totalAcuan, minimum: totalMin, ppn: totalAcuan * 1.11, perM2: totalBlast ? totalAcuan / totalBlast : 0 },
    workload: wl,
    workloadTotal: { hariRegu, orangHari, perRegu: hariRegu / Math.max(1, input.regu) },
    bahan,
    mirip,
  };
}

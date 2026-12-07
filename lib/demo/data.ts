/* DATA DEMO — 100% sintetis (material Accurate & model workload). */
import { rng, roundTo, type Rng } from "./rng.ts";
import type { CalibrationShip, GroupCoef, Material, Purchase, RbMedian, StockRow, WorkloadModel } from "../types.ts";

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const shift = (base: Date, days: number) => isoDay(new Date(base.getTime() + days * 86400000));

/* ───────── Material & faktur ───────── */
const MAT_CATS: { kat: string; sat: string[]; items: string[]; base: [number, number] }[] = [
  { kat: "Plat & profil", sat: ["Lbr", "Btg"], base: [250_000, 9_000_000], items: ["Plate (A) thickness {t}mm x 4` x 8`", "Plate (A) thickness {t}mm x 5` x 20`", "ANGLE BAR size. {a} x {a} x {t} mm", "FLAT BAR size. {t} x {a} mm", "Square bar size. {a} x {a} mm", "Roundbar size. {f}", "DEFORMED BAR size. {a} mm", "UNP size. {a}"] },
  { kat: "Pipa & fitting", sat: ["Btg", "Pcs"], base: [40_000, 2_500_000], items: ["PIPE SEAMLESS size. {f} SCH 40", "PIPE SEAMLESS size. {f} SCH 80", "ELBOW 90 LR size. {f}", "FLANGE SORF size. {f} JIS 10K", "REDUCER CONC size. {f}", "TEE EQUAL size. {f}"] },
  { kat: "Valve", sat: ["Pcs", "Ea"], base: [350_000, 6_500_000], items: ["Marine gate valve bronze size. {f} 5K", "Marine gate valve cast iron size. {f} 10K", "Globe valve size. {f} 10K", "Check valve swing size. {f}", "Butterfly valve size. {f}"] },
  { kat: "Cat & thinner", sat: ["Ltr", "Pail"], base: [30_000, 220_000], items: ["CAT PRIMER EPOXY {c}", "CAT ANTIFOULING {c}", "CAT TOPCOAT {c}", "SEALER TIE COAT {c}", "THINNER NO.{n}"] },
  { kat: "Elektrikal", sat: ["Pcs", "Mtr", "Roll"], base: [15_000, 4_800_000], items: ["KABEL NYY {k}", "MCB {n}A", "RUMAH LAMPU TL {n} WATT", "MARINE WARNING LIGHT {c}", "TERMINAL BLOK {n}A", "Accu basah {n}AH"] },
  { kat: "Bolt nut", sat: ["Psg", "Pcs", "Box"], base: [1_500, 90_000], items: ["B/N galvanis size. {f} X {a}mm", "B/N SS304 size. {f} X {a}mm", "U-BOLT size. {f}", "Wire clip size. {n}mm"] },
  { kat: "Unit, Kendaraan, Mesin", sat: ["Ea", "Set", "Unit"], base: [120_000, 15_000_000], items: ["FILTER OLI {p}", "FUEL FILTER {p}", "AIR FILTER {p}", "V-BELT {p}", "SEAL KIT {p}", "BEARING {p}"] },
  { kat: "Consumable las", sat: ["Kg", "Box", "Tbg"], base: [18_000, 1_600_000], items: ["ELEKTRODA E6013 {d}mm", "ELEKTRODA E7016 {d}mm", "KAWAT LAS CO2 {d}mm", "GAS OKSIGEN", "GAS ACETYLENE", "GAS CO2"] },
  { kat: "Safety / APD", sat: ["Pcs", "Psg"], base: [12_000, 650_000], items: ["KACA MATA SAFETY", "SARUNG TANGAN KULIT", "SAFETY SHOES", "HELM SAFETY {c}", "BODY HARNESS", "MASKER RESPIRATOR"] },
  { kat: "BBM & pelumas", sat: ["Ltr", "Drum"], base: [12_000, 7_500_000], items: ["BBM SOLAR", "BENSIN", "OLI MESIN SAE {n}", "GREASE {p}", "OLI HIDROLIK {n}"] },
  { kat: "Abrasive & blasting", sat: ["Sak", "Ret", "Kg"], base: [30_000, 1_800_000], items: ["PASIR BLASTING {n} MESH", "STEEL GRIT G{n}", "PASIR PUTIH", "COPPER SLAG"] },
  { kat: "Umum", sat: ["Pcs", "Ls", "Unit"], base: [5_000, 3_000_000], items: ["TANDON IBC", "TERPAL {n}x{n}", "TALI TAMBANG {d}mm", "KUAS CAT {n}\"", "ROLL CAT {n}\"", "GERINDA DISC {n}\""] },
];

const VENDORS = [
  "PT. Baja Arunika Lestari", "PT. Samudra Teknik Mandiri", "CV. Borneo Karya Prima", "PT. Mahakam Coating Indo",
  "CV. Delta Valve Nusantara", "PT. Sinar Elektrik Timur", "CV. Kaltim Safety Center", "PT. Petro Lumas Makmur",
  "CV. Pesisir Abrasive", "PT. Teluk Bolt Sejahtera", "CV. Mitra Filter Utama", "Pemasok Umum",
];

function fillItem(r: Rng, tpl: string) {
  return tpl
    .replace(/\{t\}/g, () => String(r.pick([3, 4, 5, 6, 8, 10, 12, 14, 16, 20])))
    .replace(/\{a\}/g, () => String(r.pick([25, 30, 40, 50, 65, 75, 80, 100, 125, 150])))
    .replace(/\{f\}/g, () => r.pick(["1/2", "3/4", "1", "1 1/4", "1 1/2", "2", "2 1/2", "3", "4", "6"]))
    .replace(/\{c\}/g, () => r.pick(["RED", "BLUE", "WHITE", "GREY", "BLACK", "YELLOW", "GREEN"]))
    .replace(/\{n\}/g, () => String(r.pick([2, 4, 6, 10, 16, 18, 20, 32, 40, 63, 100, 150, 200])))
    .replace(/\{k\}/g, () => r.pick(["2x1.5", "3x2.5", "4x4", "4x6", "4x10"]))
    .replace(/\{p\}/g, () => `${r.pick(["J", "C", "P", "MN", "KT"])}${r.int(1000, 99999)}`)
    .replace(/\{d\}/g, () => String(r.pick([2.6, 3.2, 4, 5, 8, 12, 16, 20])));
}

export function demoMaterials(today: Date) {
  const r = rng(20261202);
  const materials: Material[] = [];
  const purchases: Purchase[] = [];
  const stock: StockRow[] = [];
  const seen = new Set<string>();
  let kodeSeq = 1000;

  for (let i = 0; i < 1400; i++) {
    const cat = MAT_CATS[i % MAT_CATS.length];
    const nama = fillItem(r, r.pick(cat.items));
    if (seen.has(nama)) continue;
    seen.add(nama);
    const satuan = r.pick(cat.sat);
    const base = roundTo(Math.exp(r.float(Math.log(cat.base[0]), Math.log(cat.base[1]))), 100);
    const fromAccurate = r.chance(0.32);
    const kode = fromAccurate || r.chance(0.4) ? String(kodeSeq++) : "";
    const vendor = r.pick(VENDORS);

    // Riwayat pembelian: material Accurate punya 1–9 faktur dalam 18 bulan
    const nBuy = fromAccurate ? r.int(1, 9) : 1;
    let price = base;
    const hist: { tgl: string; harga: number; vendor: string; qty: number }[] = [];
    let ageDays = fromAccurate ? r.int(1, 420) : r.int(150, 1100);
    for (let b = 0; b < nBuy; b++) {
      const v = r.chance(0.7) ? vendor : r.pick(VENDORS);
      hist.unshift({ tgl: shift(today, -ageDays), harga: price, vendor: v, qty: r.int(1, 40) });
      ageDays += r.int(20, 90);
      price = roundTo(price / (1 + r.normal(0.03, 0.12)), 100);
    }
    const last = hist[hist.length - 1];
    const prev = [...hist].reverse().find((h) => h.harga !== last.harga);
    const in12 = hist.filter((h) => Date.parse(h.tgl) > today.getTime() - 365 * 86400000);
    const umur = Math.round((today.getTime() - Date.parse(last.tgl)) / 86400000);
    const stok = fromAccurate ? (r.chance(0.25) ? 0 : r.int(1, 120)) : null;

    materials.push({
      key: kode ? `K:${kode}` : `N:${nama.replace(/\W/g, "").toUpperCase()}`,
      kode,
      nama,
      kategori: cat.kat,
      satuan,
      harga: last.harga,
      tgl: last.tgl,
      vendor: last.vendor,
      sumber: fromAccurate ? "Accurate" : "Manual",
      hargaSebelum: prev?.harga ?? null,
      tglSebelum: prev?.tgl ?? null,
      perubahan: prev ? last.harga / prev.harga - 1 : null,
      min12: in12.length ? Math.min(...in12.map((h) => h.harga)) : null,
      avg12: in12.length ? in12.reduce((s, h) => s + h.harga, 0) / in12.length : null,
      max12: in12.length ? Math.max(...in12.map((h) => h.harga)) : null,
      vendorTermurah: in12.length ? in12.reduce((a, b) => (b.harga < a.harga ? b : a)).vendor : "",
      jumlahBeli: hist.length,
      umurHari: umur,
      status: umur <= 90 ? "SEGAR" : umur <= 365 ? "PERLU CEK" : "LAMA > 1 THN",
      stok,
    });

    if (fromAccurate) {
      hist.forEach((h, idx) =>
        purchases.push({
          tgl: h.tgl,
          noFaktur: `INV-${h.tgl.slice(2, 7).replace("-", "")}/${String(1000 + idx + i).slice(-4)}`,
          vendor: h.vendor,
          kode,
          nama,
          qty: h.qty,
          satuan,
          harga: h.harga,
          total: h.harga * h.qty,
        }),
      );
      if (stok !== null) {
        const gudangs = r.chance(0.3) ? ["Utama", r.pick(["Workshop", "Dock 1", "Dock 2"])] : ["Utama"];
        gudangs.forEach((g, gi) => {
          const q = gi === 0 ? stok : r.int(0, Math.max(1, Math.round(stok / 3)));
          stock.push({ kode, nama, gudang: g, stok: q, satuan, nilai: q * last.harga });
        });
      }
    }
  }
  purchases.sort((a, b) => b.tgl.localeCompare(a.tgl));
  return { materials, purchases, stock };
}

/* ───────── Model workload (koefisien karangan, struktur sama dengan W3) ───────── */
export function demoWorkload(): WorkloadModel {
  const TUG: GroupCoef = { grup: "TUG", k: 1.08, tau: 0.7, s: 1.04, N: 0.62, bwh: 1, rasioBot: 1.28, rasioTop: 1.22, zincA: 19, zincB: 0.024, hariDasar: 21, hariPerTon: 2.1, dLo: 5, dHi: 5, sandar: 12, airPerHari: 1.1, limbahPerM2: 0.0098, p25: 1.4, p50: 2.6, p75: 4.4, p90: 7.2, n: 14, mape: 0.15, mape90: 0.31, mapeTop: 0.2, lMin: 22, lMax: 31 };
  const BARGE: GroupCoef = { grup: "BARGE", k: 0.86, tau: 1, s: 2.2, N: 0.93, bwh: 0, rasioBot: 1.36, rasioTop: 1.15, zincA: 20, zincB: 0.011, hariDasar: 25, hariPerTon: 0.3, dLo: 7, dHi: 5, sandar: 4, airPerHari: 1.4, limbahPerM2: 0.0058, p25: 1.1, p50: 2, p75: 8.9, p90: 14, n: 14, mape: 0.1, mape90: 0.24, mapeTop: 0.09, lMin: 55, lMax: 100 };
  const rbMedians: RbMedian[] = [
    ["RB-DOK", "Sewa dok selama perbaikan", "hari", 1_450_000, 1_850_000], ["RB-SANDAR", "Sewa tempat sandar (after repair)", "hari", 480_000, 480_000],
    ["RB-MCK", "Fasilitas MCK untuk ABK", "Ls", 1_600_000, 1_500_000], ["RB-SAMPAH", "Tempat penampungan sampah", "Ls", 1_600_000, 1_500_000],
    ["RB-GUDANG", "Tempat penyimpanan material/logistik", "Ls", 2_000_000, 2_150_000], ["RB-LIMBAH", "Penampungan limbah B3", "ton", 6_800_000, 6_800_000],
    ["RB-DRAFT", "Pengecatan draft mark & nama kapal", "Ls", 1_300_000, 1_300_000], ["RB-WATCH", "Safety watchman during drydock", "hari", 430_000, 390_000],
    ["RB-SECUR", "Security guard (2 shift)", "hari", 430_000, 390_000], ["RB-LISTRIK", "Suplai listrik 16A 380V", "hari", 640_000, 640_000],
    ["RB-AIR", "Suplai air tawar", "ton", 88_000, 78_000], ["RB-APAR", "Penyediaan APAR", "Ls", 3_700_000, 3_500_000],
    ["RB-ZINC", "Pemasangan zinc anode", "pcs", 145_000, 145_000],
  ].map(([kode, uraian, satuan, tb, tongkang]) => ({ kode: String(kode), uraian: String(uraian), satuan: String(satuan), tb: Number(tb), tongkang: Number(tongkang) }));

  const r = rng(28);
  const calibration: CalibrationShip[] = [];
  const tugNames = ["TB. ARUNA BAHARI", "TB. SAMUDRA JAYA 7", "TB. KALTIM PERKASA", "TB. MAHAKAM 21", "TB. BORNEO STAR", "TB. DELTA RAYA 3", "TB. SINAR TIMUR", "TB. PESISIR 88", "TB. TELUK INDAH", "TB. MANDIRI 12", "TB. CAHAYA LAUT", "TB. NUSA KARYA", "TB. BINTANG 09", "TB. GALANG 5"];
  const bgNames = ["BG. ARUNA 301", "BG. SAMUDRA 2302", "BG. KALTIM 88", "BG. MAHAKAM 270", "OB. BORNEO 1", "BG. DELTA 3008", "BG. SINAR 250", "OB. PESISIR 2", "BG. TELUK 330", "BG. MANDIRI 2", "BG. CAHAYA 300", "BG. NUSA 271", "OB. BINTANG 5", "BG. GALANG 230"];
  tugNames.forEach((kapal) => {
    const L = r.float(22.5, 30.5), B = r.float(6, 9), D = r.float(2.7, 4.2);
    const bottom = TUG.k * L * (B + 2 * TUG.tau * D) * r.float(0.85, 1.15);
    calibration.push({ kapal, tipe: "TB", grup: "TUG", L: +L.toFixed(2), B: +B.toFixed(2), D: +D.toFixed(2), bottomRb: Math.round(bottom), hariRb: r.int(18, 45), replatingRb: roundTo(bottom * r.float(1, 5), 10), nilaiRb: roundTo(r.float(380, 1200) * 1e6, 1000) });
  });
  bgNames.forEach((kapal) => {
    const L = r.float(56, 100), B = r.float(16, 30), D = r.float(3.6, 6.5);
    const bottom = BARGE.k * L * (B + 2 * BARGE.tau * D) * r.float(0.88, 1.12);
    calibration.push({ kapal, tipe: kapal.startsWith("OB") ? "OB" : "BG", grup: "BARGE", L: +L.toFixed(2), B: +B.toFixed(2), D: +D.toFixed(2), bottomRb: Math.round(bottom), hariRb: r.int(20, 55), replatingRb: roundTo(bottom * r.float(0.8, 9), 10), nilaiRb: roundTo(r.float(700, 3500) * 1e6, 1000) });
  });
  return { coef: { TUG, BARGE }, rbMedians, calibration };
}


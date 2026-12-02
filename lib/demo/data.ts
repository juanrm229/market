/* DATA DEMO — 100% sintetis. Bentuk & alur meniru spreadsheet asli, tetapi nama,
   harga, koefisien dan client semuanya karangan. Dipakai bila kredensial Google
   belum diisi, supaya repo publik tidak memuat data perusahaan. */
import { rng, roundTo, type Rng } from "./rng.ts";
import { addMonths, slugify } from "../parse.ts";
import type {
  CalibrationShip,
  EstimateArchive,
  GroupCoef,
  Job,
  MarketPrice,
  Material,
  PricePeriod,
  Project,
  PublishedPrice,
  Purchase,
  RbMedian,
  StockRow,
  WorkloadModel,
} from "../types";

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

/* ───────── Harga jasa (HPP) ───────── */
const JOB_CATS: { kat: string; prefix: string; sat: string[]; base: [number, number]; names: string[] }[] = [
  { kat: "Blasting & painting", prefix: "BP", sat: ["m2"], base: [2_000, 160_000], names: [] },
  { kat: "Docking", prefix: "DK", sat: ["paket"], base: [3_000_000, 60_000_000], names: [] },
  { kat: "Layanan umum dock", prefix: "LU", sat: ["hari", "paket", "ton", "kapal"], base: [50_000, 8_000_000], names: ["Sewa crane mobile 25T", "Sewa forklift", "Penyediaan scaffolding", "Gas free certificate", "Pembersihan tangki", "Pengangkutan limbah", "Penerangan kerja malam", "Pemadam kebakaran standby", "Kompresor angin 375 cfm", "Tenaga bantu umum"] },
  { kat: "Replating & konstruksi", prefix: "RP", sat: ["kg"], base: [22_000, 60_000], names: [] },
  { kat: "Piping", prefix: "PP", sat: ["joint", "m", "pcs"], base: [80_000, 2_200_000], names: ["Ganti pipa air laut", "Fabrikasi spool pipa", "Pengelasan flange", "Pressure test pipa", "Ganti pipa bahan bakar", "Insulasi pipa gas buang"] },
  { kat: "Outfitting", prefix: "OL", sat: ["pcs", "set", "m"], base: [60_000, 6_000_000], names: ["Ganti railing", "Ganti tangga monyet", "Perbaikan pintu kedap", "Ganti fender karet", "Ganti bollard", "Perbaikan hatch cover"] },
  { kat: "Bubut & machining", prefix: "BB", sat: ["pcs", "jam"], base: [150_000, 9_000_000], names: ["Bubut as propeller", "Pembuatan bushing", "Balancing propeller", "Pembuatan baut khusus", "Machining flange kopling"] },
  { kat: "Alat angkat", prefix: "AA", sat: ["paket", "jam"], base: [500_000, 14_000_000], names: ["Sewa crawler crane", "Sewa chain block", "Rigging khusus"] },
  { kat: "Vendor all-in - Machinery, pompa, elektrik, alignment", prefix: "VM", sat: ["unit", "ls"], base: [2_000_000, 80_000_000], names: ["Overhaul pompa", "Shaft alignment", "Megger test", "Rewinding motor", "Overhaul generator"] },
  { kat: "Vendor all-in - Sistem penggerak & kemudi", prefix: "VP", sat: ["unit", "set"], base: [4_000_000, 120_000_000], names: ["Cabut pasang propeller", "Cabut pasang kemudi", "Clearance as kemudi", "Ganti seal stern tube"] },
  { kat: "Vendor all-in - Service valve & strainer", prefix: "VV", sat: ["pcs"], base: [150_000, 4_000_000], names: ["Service gate valve", "Service sea chest strainer", "Service check valve", "Service butterfly valve"] },
  { kat: "Vendor all-in - UT / NDT / kalibrasi", prefix: "VU", sat: ["titik", "ls"], base: [15_000, 9_000_000], names: ["UT thickness gauging", "Dye penetrant test", "Kalibrasi tangki", "Kalibrasi alat ukur"] },
  { kat: "Vendor all-in - Cleaning & manhole", prefix: "VC", sat: ["m3", "pcs"], base: [100_000, 3_500_000], names: ["Cleaning tangki ballast", "Buka tutup manhole", "Cleaning sea chest"] },
  { kat: "Vendor all-in - Carpenter / interior", prefix: "VI", sat: ["m2", "set"], base: [150_000, 7_000_000], names: ["Ganti lantai akomodasi", "Ganti plafon", "Perbaikan lemari ABK"] },
];

const BP_JOBS = [
  ["BP-01", "Sekrap bagian bawah air"], ["BP-02", "Cuci air tawar (HP water jet)"], ["BP-03", "Sweep / spot blast SA 2.0"],
  ["BP-04", "Full blast SA 2.0"], ["BP-05", "Full blast keras (SA 2.5)"], ["BP-06", "Pengecatan 1 lapis - jasa (cat owner)"],
  ["BP-07", "Sistem BOTTOM 3 lapis - jasa (cat owner)"], ["BP-08", "Sistem TOPSIDE 2 lapis - jasa (cat owner)"],
  ["BP-09", "Sistem BOTTOM 3 lapis + cat galangan"], ["BP-10", "Sistem TOPSIDE 2 lapis + cat galangan"],
] as const;
const BP_PRICE: Record<string, number> = { "BP-01": 6_900, "BP-02": 6_400, "BP-03": 69_000, "BP-04": 72_000, "BP-05": 104_000, "BP-06": 6_100, "BP-07": 20_500, "BP-08": 13_700, "BP-09": 139_000, "BP-10": 79_000 };

export function demoJobs(): Job[] {
  const r = rng(764);
  const jobs: Job[] = [];
  const push = (kode: string, pekerjaan: string, spesifikasi: string, kategori: string, satuan: string, acuan: number) => {
    const markup = Math.max(0.08, r.normal(0.24, 0.12));
    const hpp = roundTo(acuan / (1 + markup), 10);
    const minimum = roundTo(hpp * 1.15, 100);
    const rbKnown = r.chance(0.18);
    const rb = rbKnown ? roundTo(acuan * r.float(0.85, 1.15), 100) : null;
    const delta = r.chance(0.6) ? r.normal(0.03, 0.05) : null;
    jobs.push({
      kode, pekerjaan, spesifikasi, kategori, satuan, hpp,
      minimum: Math.min(minimum, acuan), buka: roundTo(Math.max(minimum, acuan * 1.04), 100), acuan, markup,
      rb, nRb: rbKnown ? r.int(3, 30) : null, batasPasar: rb ? roundTo(rb * 1.1, 100) : null,
      deltaHpp: delta, status: rbKnown ? "PASS - harga pasar" : markup < 0.12 ? "TINJAU - markup tipis" : "COST-PLUS",
      keyakinan: rbKnown ? "KUAT" : r.pick(["SEDANG", "SEDANG", "RENDAH"]),
    });
  };

  BP_JOBS.forEach(([k, n]) => push(k, n, "per m2 permukaan", "Blasting & painting", "m2", BP_PRICE[k]));
  for (let i = 11; i <= 40; i++) push(`BP-${i}`, r.pick(["Touch up", "Pengecatan tangki", "Pengecatan deck", "Coating epoxy", "Blasting tangki"]) + ` ${r.pick(["ruang mesin", "ballast", "air tawar", "cargo", "akomodasi"])}`, "per m2 permukaan", "Blasting & painting", "m2", roundTo(r.float(8_000, 150_000), 100));

  const winds: [string, string, number][] = [["N", "Normal (jam kerja)", 1], ["M", "Lembur malam 16.00-20.00", 1.25], ["S", "Subuh 00.00-08.00", 1.4], ["L", "Hari libur / Minggu", 1.6]];
  const dkBase: [string, string, number][] = [["DK-TB", "Tugboat / SPOB", 19_500_000], ["DK-230", "Tongkang < 240 ft", 31_000_000], ["DK-250", "Tongkang 240-259 ft", 36_000_000], ["DK-270", "Tongkang 260-279 ft", 42_000_000], ["DK-300", "Tongkang ≥ 280 ft", 49_000_000]];
  dkBase.forEach(([k, spec, p]) => {
    winds.forEach(([suf, w, f]) => push(`${k}-${suf}`, `Docking - undocking (${w})`, spec, "Docking", "paket", roundTo(p * f, 1000)));
    push(`${k}-A`, "Asistensi tali temali dari darat & persiapan ganjal", spec, "Docking", "paket", roundTo(p * 0.19, 1000));
  });

  const lu: [string, string, string, number][] = [
    ["LU-68", "Asistensi dengan mooring boat (naik & turun dock)", "kapal", 6_400_000],
    ["LU-72", "Suplai listrik 16A 380V selama di dock & sandar", "hari", 760_000],
    ["LU-73", "Penyambungan listrik darat ke kapal", "paket", 280_000],
    ["LU-74", "Security guard (2 shift)", "hari", 520_000],
    ["LU-75", "Suplai air tawar", "ton", 76_000],
    ["LU-76", "Penyediaan APAR selama di atas dock", "kapal", 1_450_000],
  ];
  lu.forEach(([k, n, s, p]) => push(k, n, "", "Layanan umum dock", s, p));
  push("AA-TB", "Penggunaan alat angkat & angkut selama di dock", "TB / SPOB", "Alat angkat", "paket", 8_900_000);
  push("AA-BG", "Penggunaan alat angkat & angkut selama di dock", "Tongkang", "Alat angkat", "paket", 13_500_000);
  push("OL-34", "Pemasangan zinc anode (anode dari owner)", "per pcs", "Outfitting", "pcs", 131_000);
  [["RP-01", "Tongkang Non class", 28_500], ["RP-02", "Tongkang KI / BKI", 31_000], ["RP-03", "Tongkang ABS / IACS", 35_500], ["RP-04", "TB/SPOB Non class", 31_800], ["RP-05", "TB/SPOB KI / BKI", 34_600], ["RP-06", "TB/SPOB ABS / IACS", 39_000]].forEach(([k, s, p]) =>
    push(String(k), `Replating plat baru ${s}`, "material + jasa, final sesuai survey/UT", "Replating & konstruksi", "kg", Number(p)),
  );

  JOB_CATS.filter((c) => c.names.length).forEach((c) => {
    const n = c.prefix === "LU" ? 30 : c.prefix === "AA" ? 10 : r.int(18, 60);
    for (let i = 1; i <= n; i++) {
      const kode = `${c.prefix}-${String(i + (c.prefix === "LU" ? 0 : 0)).padStart(2, "0")}`;
      if (jobs.some((j) => j.kode === kode)) continue;
      const nm = r.pick(c.names);
      push(kode, nm, r.pick(["ukuran kecil", "ukuran sedang", "ukuran besar", `dia. ${r.pick(["2\"", "4\"", "6\"", "8\""])}`, "standar", ""]), c.kat, r.pick(c.sat), roundTo(Math.exp(r.float(Math.log(c.base[0]), Math.log(c.base[1]))), 100));
    }
  });
  return jobs;
}

export function demoPublished(jobs: Job[]): PublishedPrice[] {
  return jobs.map((j) => ({
    kode: j.kode, kategori: j.kategori, pekerjaan: j.pekerjaan, spesifikasi: j.spesifikasi, satuan: j.satuan,
    minimum: j.minimum ?? 0, acuan: j.acuan ?? 0,
  }));
}

export function demoMarket(): MarketPrice[] {
  const r = rng(77);
  const src = [
    ["HPS pemerintah", "Instansi A — paket docking kapal patroli", "Jawa / Batam"],
    ["Penawaran galangan", "Galangan Teluk Mahakam", "Samarinda"],
    ["Penawaran galangan", "Galangan Delta Kariangau", "Balikpapan"],
    ["Tender", "Tender BUMN pelayaran", "Kaltim"],
    ["Vendor web", "Vendor blasting nasional", "Nasional"],
    ["Invoice pembanding", "Galangan Pesisir Timur", "Bontang"],
  ];
  const items: [string, string, string, number][] = [
    ["Sandblasting SA 2,5 lambung", "m2", "BP-05", 98_000], ["Sandblasting SA 2.0", "m2", "BP-04", 70_000],
    ["Docking handling (naik-turun dok)", "paket", "DK-TB-N", 20_000_000], ["Sewa dock per hari", "hari", "", 2_000_000],
    ["Pengecatan bottom 3 lapis jasa", "m2", "BP-07", 21_000], ["Suplai air tawar", "ton", "LU-75", 85_000],
    ["Security guard", "hari", "LU-74", 450_000], ["Replating TB non class", "kg", "RP-04", 33_000],
  ];
  return Array.from({ length: 22 }, (_, i) => {
    const [jenis, penyedia, lokasi] = r.pick(src);
    const [item, satuan, kodeHpp, base] = r.pick(items);
    const harga = roundTo(base * r.float(0.65, 1.6), 1000);
    return {
      no: i + 1, tanggal: r.pick(["2024", "2025", "±2025", "2026"]), jenis, penyedia, lokasi, item, satuan, harga, kodeHpp,
      setara: harga, keyakinan: r.pick(["KUAT", "SEDANG", "RENDAH"]), dipakai: r.chance(0.8), url: "", catatan: "Data demo",
    };
  });
}

export function demoPeriods(): PricePeriod[] {
  return [
    { id: "DH-2026-09 Rev.00", mulai: "2026-09-01", sampai: "2026-10-19", disetujui: "Lead Marketing", status: "BERAKHIR", jumlah: 702, diterbitkan: "2026-08-30", catatan: "Periode awal" },
    { id: "DH-2026-10 Rev.01", mulai: "2026-10-20", sampai: "2026-11-12", disetujui: "", status: "DITARIK", jumlah: 764, diterbitkan: "2026-10-18", catatan: "Draft tidak disetujui" },
    { id: "DH-2026-11 Rev.00", mulai: "2026-11-13", sampai: "masih berlaku", disetujui: "Lead Marketing", status: "BERLAKU", jumlah: 764, diterbitkan: "2026-11-14", catatan: "Data demo" },
  ];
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

export function demoArchive(today: Date): EstimateArchive[] {
  const r = rng(404);
  return Array.from({ length: 14 }, (_, i) => {
    const tug = r.chance(0.6);
    const L = tug ? r.float(22, 31) : r.float(56, 92);
    const B = tug ? r.float(6, 9) : r.float(16, 28);
    const D = tug ? r.float(2.8, 4) : r.float(3.6, 6);
    const bottom = tug ? 1.08 * L * (B + 1.4 * D) : 0.86 * L * (B + 2 * D);
    const acuan = roundTo(bottom * r.float(600_000, 900_000), 1000);
    return {
      waktu: shift(today, -i * r.int(3, 9)), oleh: r.pick(["staff.estimator", "marketing.lead", "ppic"]),
      kapal: (tug ? "TB. " : "BG. ") + r.pick(["ARUNA", "SAMUDRA", "BORNEO", "MAHAKAM", "DELTA", "NUSA"]) + " " + r.int(1, 99),
      owner: r.pick(CLIENT_NAMES), jenis: tug ? "Tugboat (TB)" : "Tongkang / Barge (BG)",
      L: +L.toFixed(1), B: +B.toFixed(1), D: +D.toFixed(2), bottom: Math.round(bottom), topside: Math.round(bottom * (tug ? 0.29 : 0.42)),
      hari: r.int(16, 40), replating: r.chance(0.5) ? 0 : roundTo(bottom * r.float(1, 4), 10), acuan, minimum: roundTo(acuan * 0.92, 1000), hpp: roundTo(acuan * 0.52, 1000),
      bottomAktual: i > 6 && r.chance(0.6) ? Math.round(bottom * r.float(0.85, 1.15)) : null, hariAktual: i > 6 && r.chance(0.6) ? r.int(15, 45) : null,
    };
  });
}

/* ───────── Client & project ───────── */
const CLIENT_NAMES = [
  "PT. ARUNIKA SAMUDRA LINES", "PT. BORNEO TIRTA PELAYARAN", "PT. DELTA MAHAKAM SHIPPING", "PT. KARYA BAHARI TIMUR", "PT. NUSA KENCANA MARITIM",
  "PT. PESISIR ANUGERAH LAUT", "PT. SINAR TELUK NIAGA", "PT. TIRTA BUANA MARINE", "PT. CAHAYA SAMUDERA ABADI", "PT. GALANG ARMADA NUSANTARA",
  "PT. LAUTAN BIRU SENTOSA", "PT. MERAK SAMUDRA PERKASA", "PT. OMBAK RAYA LOGISTIK", "PT. PELANGI BAHARI JAYA", "PT. RANTAU SAMUDRA",
  "PT. SAMUDRA EMAS TRANS", "PT. TANJUNG KARANG MARINE", "PT. ULIN BORNEO SHIPPING", "PT. WAHANA TIRTA PERSADA", "PT. ANGKASA BAHARI",
  "PT. BINTANG LAUT TIMUR", "PT. DERMAGA SEJAHTERA", "PT. EKA SAMUDRA LESTARI", "PT. FAJAR MARITIM INDO", "PT. GELOMBANG MAS",
  "PT. HALUAN NUSA PELAYARAN", "PT. INTAN SAMUDERA", "PT. JANGKAR MAS MARINE", "PT. KEMUDI ANDALAN", "PT. LABUAN TIRTA",
  "PT. MAJU BAHARI KALTIM", "PT. NAKHODA PRIMA", "PT. ORCA MARINE SERVICES", "PT. PALKA NUSANTARA", "PT. QUANTUM SHIPPING",
  "PT. RAJAWALI SAMUDRA", "PT. SELAT MAKASSAR LINES", "PT. TEGUH BAHARI", "PT. UTAMA TONGKANG", "PT. VIKTORI MARITIM",
  "PT. WIRA SAMUDRA", "PT. YUDHA PELAYARAN", "PT. ZAMRUD LAUT", "CV. MITRA KAPAL MANDIRI", "CV. ANUGRAH TUNDA",
  "PT. ALUR SUNGAI MAHAKAM", "PT. BATUBARA LOGISTIK LAUT", "PT. CEMARA SAMUDRA", "PT. DAYA BAHARI", "PT. ELANG LAUT",
  "PT. FLORES MARITIM", "PT. GUNUNG SAMUDRA", "PT. HARAPAN TUNDA", "PT. INDAH KAPAL", "KANTOR SYAHBANDAR DEMO", "PT. JAYA TONGKANG",
];

const SHIP_PREFIX: [string, string, number][] = [["TB.", "Tug Boat", 0.45], ["BG.", "Barge", 0.35], ["OB.", "Oil Barge", 0.06], ["SPOB.", "SPOB", 0.05], ["AWB.", "Accommodation Work Barge", 0.03], ["MP.", "Crew Boat", 0.06]];
const SHIP_WORDS = ["ARUNA", "SAMUDRA", "BORNEO", "MAHAKAM", "DELTA", "NUSA", "KENCANA", "TELUK", "CAHAYA", "BINTANG", "PERKASA", "SEJATI", "MANDIRI", "EMERALD", "GLORIA", "PRIMA"];

export function demoProjects(today: Date): Project[] {
  const r = rng(56);
  const projects: Project[] = [];
  let no = 1;
  CLIENT_NAMES.forEach((client, ci) => {
    const big = ci < 8;
    const nShips = big ? r.int(2, 5) : r.int(1, 2);
    const fleet = big ? r.int(10, 45) : r.int(1, 12);
    const top = r.pick(["DP 0%, Final 100% sebelum kapal keluar", "DP 30%, Progress 40%, Final 30% sebelum kapal keluar", "DP 50%, Final sebelum kapal keluar", "DP 30%, Progress 40%, Final 30% (30 hari setelah keluar)"]);
    const latePay = r.chance(0.3) ? r.int(22, 60) : r.int(0, 18);
    for (let s = 0; s < nShips; s++) {
      const [pre, jenis] = (() => {
        let x = r.next();
        for (const p of SHIP_PREFIX) { if ((x -= p[2]) <= 0) return p; }
        return SHIP_PREFIX[0];
      })();
      const kapal = `${pre} ${r.pick(SHIP_WORDS)} ${r.chance(0.5) ? r.int(1, 99) : r.int(200, 3500)}`;
      const nDock = big ? r.int(1, 3) : r.chance(0.3) ? 2 : 1;
      const interval = r.pick([9, 12, 18, 24, 24, 30]);
      let start = shift(today, -r.int(60, 1050));
      for (let d = 0; d < nDock; d++) {
        const dur = r.int(14, 60);
        const nilai = roundTo((jenis === "Tug Boat" ? r.float(250, 1100) : jenis === "Crew Boat" ? r.float(40, 150) : r.float(500, 3200)) * 1e6, 1);
        const finish = shift(new Date(start), dur + r.int(0, 10));
        projects.push({
          no: no++, client, contact: `Bpk. ${r.pick(["Andi", "Budi", "Raymond", "Eko", "Catur", "Dimas", "Hendra", "Yusuf"])}`, email: "", telp: "",
          alamat: r.pick(["Balikpapan, Kalimantan Timur", "Samarinda, Kalimantan Timur", "Jakarta Utara, DKI Jakarta", "Surabaya, Jawa Timur", "Banjarmasin, Kalimantan Selatan"]),
          fleet, kapal, jenisKapal: jenis, klass: r.pick(["BKI", "BKI", "Non class", "ABS"]), statusDocking: r.pick(["SS", "IS", "IS", "AS"]),
          periode: start.slice(0, 7), naikDock: start, turunDock: shift(new Date(start), dur), finish, durasiPlan: dur - r.int(-5, 8), nilai,
          margin: +(r.normal(23, 5)).toFixed(1), survey: r.pick(["SB", "B", "C", "C", "K"]), top, telatBayar: latePay, tipe: "", statusProject: Date.parse(finish) < today.getTime() ? "✅ Selesai" : "🔧 Berjalan",
          tahun: Number(start.slice(0, 4)), kodeKapal: kapal.replace(/[^A-Z0-9]/g, ""), tglSelesai: finish, tglAcuan: start,
        });
        start = addMonths(start, interval);
        if (Date.parse(start) > today.getTime() - 20 * 86400000) break;
      }
    }
  });
  // beberapa kapal sedang dikerjakan sekarang (untuk peta galangan)
  const ongoing = [...projects].sort((a, b) => b.nilai - a.nilai).slice(0, 5);
  ongoing.forEach((p, i) => {
    const naik = shift(today, -(4 + i * 6));
    const dur = 18 + i * 4;
    const turun = shift(new Date(naik), dur);
    Object.assign(p, {
      naikDock: naik, turunDock: turun, finish: shift(new Date(turun), 6), tglSelesai: shift(new Date(turun), 6), tglAcuan: naik,
      durasiPlan: dur, statusProject: "🔧 Berjalan", tahun: Number(naik.slice(0, 4)), periode: naik.slice(0, 7),
    });
  });
  projects.sort((a, b) => (a.tglAcuan ?? "").localeCompare(b.tglAcuan ?? ""));
  const count = new Map<string, number>();
  projects.forEach((p, i) => {
    p.no = i + 1;
    const n = (count.get(p.client) ?? 0) + 1;
    count.set(p.client, n);
    p.tipe = n >= 2 ? "REPEATED" : "NEW";
  });
  return projects;
}

export const demoSlug = slugify;

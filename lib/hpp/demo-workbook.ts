/* Workbook DEMO — 100% sintetis. Struktur sheet, nama parameter, rumus dan pola harga meniru
   Kalkulator HPP (PARAMETER, 02 PARAMETER, HARGA MATERIAL, sheet hitung, DB_HARGA, DB_DETAIL),
   tetapi seluruh angka & pekerjaan karangan. Dipakai bila SHEET_HPP_ID belum diisi dan sebagai
   fixture tes, sehingga repo publik tidak memuat data perusahaan. */
import { Workbook, type ApiSheet } from "./workbook.ts";
import { colLetter } from "./formula.ts";

type Cell = string | number | boolean | null;
class G {
  name: string;
  id: number;
  rows: Cell[][] = [];
  constructor(name: string, id: number) {
    this.name = name;
    this.id = id;
  }
  set(r: number, c: number, v: Cell) {
    (this.rows[r] ??= [])[c] = v;
  }
  row(r: number, ...vals: Cell[]) {
    vals.forEach((v, i) => v !== undefined && this.set(r, i, v));
  }
  api(): ApiSheet {
    return {
      properties: { title: this.name, sheetId: this.id },
      data: [
        {
          rowData: this.rows.map((row) => ({
            values: (row ?? []).map((v) =>
              v === null || v === undefined ? {} : typeof v === "string" && v.startsWith("=") ? { userEnteredValue: { formulaValue: v } } : { effectiveValue: typeof v === "number" ? { numberValue: v } : typeof v === "boolean" ? { boolValue: v } : { stringValue: v } },
            ),
          })),
        },
      ],
    };
  }
}

interface NameDef {
  name: string;
  g: G;
  r: number;
  c: number;
  r1?: number;
}

export function buildDemoWorkbook(): Workbook {
  const names: NameDef[] = [];
  const nm = (name: string, g: G, r: number, c: number, r1?: number) => names.push({ name, g, r, c, r1 });

  /* ── PARAMETER (panel) ── */
  const P = new G("PARAMETER", 1);
  P.row(2, "", "PANEL PARAMETER");
  P.row(11, "", "Parameter", "Kode (rumus)", "NILAI DIPAKAI", "Satuan", "Keterangan / sumber", "Baseline");
  let pr = 12;
  const grp = (t: string) => P.row(pr++, "", t);
  const par = (label: string, key: string, v: number, unit: string, note = "") => {
    P.row(pr, "", label, key, v, unit, note, v);
    nm(key, P, pr, 3);
    pr++;
  };
  grp("HARGA ENERGI & UPAH");
  par("Harga solar industri (belum pajak)", "SOLAR_PUBLIK", 25000, "Rp/ltr", "Perbarui tiap periode. Mengubah semua HPP yang memakai alat, genset, kompresor.");
  par("Pajak BBM daerah tidak dapat dikreditkan", "PBBKB", 0, "%", "Isi bila faktur solar memuat PBBKB.");
  par("UMK kota", "UMK", 3800000, "Rp/bulan", "Dasar upah per jam dan lembur.");
  par("Uang makan per orang per hari", "MAKAN", 23000, "Rp/org");
  grp("INDEKS PERUBAHAN HARGA (0% = harga beli terakhir)");
  par("Plat, profil, roundbar, pipa", "IDX_BAJA", 0, "%", "Contoh: baja naik 8% → isi 8%.");
  par("Elektroda & kawat gouging", "IDX_LAS", 0, "%");
  par("Gas potong (O2, LPG, C2H2)", "IDX_GAS", 0, "%");
  par("Cat, thinner & pasir blasting", "IDX_CAT", 0, "%");
  par("Consumable & part lain", "IDX_LAIN", 0, "%");
  par("Tarif pemborong", "IDX_PEMBORONG", 0, "%");
  par("Harga vendor luar", "IDX_VENDOR", 0, "%");
  grp("KEBIJAKAN HARGA JUAL");
  par("Overhead galangan", "OH", 0.05, "% biaya");
  par("Pengali material & consumable disediakan galangan", "UPLIFT", 1.1, "x");
  par("Margin jasa galangan - rendah (= harga minimum)", "MARGIN_C1", 0.15, "%", "Harga minimum = HPP × (1 + margin rendah).");
  par("Margin jasa galangan - buka", "MARGIN_C2", 0.25, "%", "Harga jual buka.");
  par("Margin jasa galangan - tinggi", "MARGIN_C3", 0.3, "%");
  par("Margin vendor luar - rendah", "MARGIN_V1", 0.1, "%");
  par("Margin vendor luar - buka", "MARGIN_V2", 0.2, "%");
  par("PPN (di luar harga jual)", "PPN", 0.11, "%");
  grp("ACUAN PASAR");
  par("Toleransi di atas median pembanding", "TOL_RB", 0.1, "%", "Harga acuan tidak melebihi median × (1 + toleransi).");
  par("Diskon dari median untuk harga bersaing", "DISK_RB", 0.05, "%");
  par("Jumlah proyek agar pembanding KUAT", "MIN_PROYEK_KUAT", 5, "proyek");
  par("Batas rasio pembanding / HPP", "RASIO_MAX", 2, "x");
  grp("DEPRESIASI");
  par("Batas bawah depresiasi", "DEP_FLOOR", 0.05, "% HPP");
  par("Depresiasi atas biaya pemakai aset", "DEP_ASET", 0.1, "% biaya aset");
  grp("SUMBER HARGA MATERIAL — ACCURATE LIVE");
  par("Pakai harga LIVE Accurate (1 = ya)", "LIVE_ON", 1, "pilihan");
  par("Batas selisih LIVE vs cadangan manual", "LIVE_CEK", 0.3, "%", "Di atas batas ini harga LIVE dikarantina; harga manual dipakai.");

  /* ── 02 PARAMETER (turunan & teknik) ── */
  const Q = new G("02 PARAMETER", 2);
  Q.row(3, "Kode", "Nama (dipakai di rumus)", "Parameter", "Nilai", "Satuan", "Jenis", "Sumber / catatan");
  Q.row(4, "A. BAHAN BAKAR & TENAGA KERJA");
  const q = (r: number, code: string, key: string, label: string, v: Cell, unit: string, jenis: string, note = "") => {
    Q.row(r, code, key, label, v, unit, jenis, note);
    nm(key, Q, r, 3);
  };
  q(5, "A1", "SOLAR", "Harga solar dipakai di semua HPP", "=SOLAR_PUBLIK*(1+PBBKB)+SOLAR_ONGKIR", "Rp/ltr", "RUMUS");
  q(6, "A2", "SOLAR_ONGKIR", "Ongkos antar solar", 0, "Rp/ltr", "INPUT");
  q(7, "B1", "JAM_BULAN", "Pembagi upah sejam", 173, "jam", "KEBIJAKAN", "PP 35/2021");
  q(8, "B2", "BEBAN_TK", "Beban pemberi kerja atas upah (BPJS & THR)", 0.196, "% upah", "KEBIJAKAN");
  q(9, "B3", "TK_JAM", "Tarif tenaga kerja per jam", "=UMK/JAM_BULAN*(1+BEBAN_TK)", "Rp/jam", "RUMUS");
  q(10, "B4", "JAM_HARI", "Jam kerja efektif per hari", 7, "jam", "KEBIJAKAN");
  q(11, "B5", "TK_HARI", "1 orang 1 hari normal (upah + makan)", "=JAM_HARI*TK_JAM+MAKAN", "Rp/hari", "RUMUS");
  Q.row(12, "C. PARAMETER TEKNIK");
  q(13, "C1", "WASTE_BG", "Sisa potong plat replating", 0.1, "%", "INPUT");
  q(14, "C2", "KWH_KG", "Energi las per kg elektroda", 3, "kWh/kg", "INPUT");
  q(15, "C3", "L_KWH", "Solar genset per kWh", 0.28, "ltr/kWh", "INPUT");

  /* ── HARGA MATERIAL ── */
  const H = new G("HARGA MATERIAL", 3);
  H.row(3, "Kode", "Nama (rumus)", "Item", "Satuan beli", "Harga beli dipakai (Rp)", "Tgl harga", "Vendor", "Isi / berat per satuan beli", "Satuan dasar", "HASIL Rp / satuan dasar", "Sumber", "Indeks harga (K2)", "Kode / nama di Accurate Live", "Faktor satuan", "Harga LIVE", "Tgl LIVE", "Vendor LIVE (sumber)", "Kunci manual?", "Harga manual (cadangan)", "Tgl manual", "Vendor manual", "Selisih LIVE vs manual", "Harga yang dipakai");
  let hr = 4;
  const sec = (t: string) => H.row(hr++, t);
  const res = (code: string, hm: string, name: string, unitBuy: string, perBuy: number, unitBase: string, grp: string, ref: string, live: number | null, manual: number, locked = false, liveDate = 46330, vendor = "CV. Contoh Pemasok") => {
    const r = hr++;
    const e = `=IF(AND(LIVE_ON=1,NOT($R${r + 1}),ISNUMBER($O${r + 1}),OR(NOT(ISNUMBER($V${r + 1})),ABS($V${r + 1})<=LIVE_CEK)),$O${r + 1},$S${r + 1})`;
    H.row(r, code, hm, name, unitBuy, e, liveDate, vendor, perBuy, unitBase, `=E${r + 1}/H${r + 1}*(1+IDX_${grp})`, "Data demo", grp, ref, null, live, live === null ? null : liveDate, live === null ? null : vendor + " (Accurate)", locked, manual, 46000, vendor, `=IF(AND(ISNUMBER($O${r + 1}),ISNUMBER($S${r + 1})),IF($S${r + 1}>0,$O${r + 1}/$S${r + 1}-1,""),"")`, `=IF($M${r + 1}="","MANUAL · belum dipetakan",IF($R${r + 1},"MANUAL · dikunci",IF(ISNUMBER($O${r + 1}),"LIVE","MANUAL")))`);
    if (hm) nm(hm, H, r, 9);
  };
  sec("PLAT BAJA");
  res("PL-A8", "HM_PL_A", "Plate (A) 8mm x 5ft x 20ft", "Lbr", 583.43, "kg", "BAJA", "847", 6827928, 7395000);
  sec("KAWAT LAS & GAS POTONG");
  res("EL-4", "HM_ELEK", "Kawat las E6013 4.0mm", "Kg", 1, "kg", "LAS", "3300", 28649, 30500);
  res("O2", "HM_O2", "Oksigen tabung (6 m3)", "Btl", 6, "m3", "GAS", "728", 99099, 125000);
  res("LPG", "HM_LPG", "LPG tabung 50 kg", "Btl", 50, "kg", "GAS", "662", 1400000, 1250000);
  sec("CAT, THINNER & PASIR");
  res("PSR", "HM_PASIR", "Pasir blasting", "Sak", 1, "sak", "CAT", "1010", 29500, 31000);
  res("CAT-P", "HM_PRIM", "Cat primer epoxy", "Ltr", 1, "ltr", "CAT", "2101", 78000, 76000);
  res("CAT-S", "HM_SEAL", "Cat sealer tie coat", "Ltr", 1, "ltr", "CAT", "2102", 82000, 80000);
  res("CAT-A", "HM_AF", "Cat antifouling", "Ltr", 1, "ltr", "CAT", "2103", 125000, 118000);
  res("CAT-T", "HM_TOPC", "Cat topcoat", "Ltr", 1, "ltr", "CAT", "2104", 94000, 93000);
  res("THN", "HM_THIN", "Thinner", "Ltr", 1, "ltr", "CAT", "1094", 36000, 38000);
  sec("GERINDA, APD & PERALATAN");
  res("GRD", "HM_GRD", "Batu gerinda 4\"", "Ea", 1, "ea", "LAIN", "151", 21622, 18288);
  res("KMT", "HM_KMT", "Kaca mata safety", "Ea", 1, "ea", "LAIN", "3601", 71900, 69000);
  res("STG", "HM_STG", "Sarung tangan kulit", "Psg", 1, "psg", "LAIN", "3602", 15500, 14000);
  res("NOZ", "HM_NOZ", "Nozzle blasting", "Ea", 1, "ea", "LAIN", "", null, 1600000, true);
  res("SWK", "HM_SEWAKOMP", "Sewa ekuivalen kompresor per hari", "Hari", 1, "hari", "LAIN", "", null, 1000000, true);

  /* ── sheet hitung ── */
  interface Job {
    kode: string;
    kategori: string;
    pekerjaan: string;
    spes: string;
    sat: string;
    key: string; // kunci pembanding RB
    comps: { grp: string; name: string; why: string; f: string }[]; // f memakai {c} = huruf kolom
    vendor?: boolean;
  }
  const jobs: Job[] = [];
  const calcs: G[] = [];

  // — B&P: baris = komponen, kolom = pekerjaan (seperti sheet 10)
  const BP = new G("10 HPP B&P", 10);
  calcs.push(BP);
  const bp: { kode: string; nama: string; prod: number; orang: number; solar: number; pasir: number; cat: number; thin: number; jasa: number; key: string; catPrice: string }[] = [
    { kode: "BP-01", nama: "Sekrap bagian bawah air", prod: 300, orang: 4, solar: 0, pasir: 0, cat: 0, thin: 0, jasa: 0, key: "sekrap | m2", catPrice: "" },
    { kode: "BP-02", nama: "Cuci air tawar (HP water jet)", prod: 800, orang: 2, solar: 10, pasir: 0, cat: 0, thin: 0, jasa: 0, key: "cuci air tawar | m2", catPrice: "" },
    { kode: "BP-04", nama: "Full blast SA 2.0", prod: 112, orang: 0, solar: 100, pasir: 1.2, cat: 0, thin: 0, jasa: 15000, key: "blasting | m2", catPrice: "" },
    { kode: "BP-05", nama: "Full blast keras (SA 2.5)", prod: 67, orang: 0, solar: 100, pasir: 1.8, cat: 0, thin: 0, jasa: 16000, key: "", catPrice: "" },
    { kode: "BP-07", nama: "Sistem BOTTOM 3 lapis - jasa (cat owner)", prod: 167, orang: 3, solar: 50, pasir: 0, cat: 0, thin: 0, jasa: 0, key: "pengecatan bottom | m2", catPrice: "" },
    { kode: "BP-09", nama: "Sistem BOTTOM 3 lapis + cat galangan", prod: 167, orang: 3, solar: 50, pasir: 0, cat: 0.65, thin: 0.08, jasa: 0, key: "pengecatan bottom | m2", catPrice: "(HM_PRIM*0.2+HM_SEAL*0.2+HM_AF*0.25)" },
  ];
  BP.row(4, "No", "Komponen / parameter");
  const bpRows = { prod: 6, orang: 7, solar: 9, jasa: 11, tk: 12, pasir: 13, sol: 14, komp: 15, nozzle: 16, apd: 17, cat: 18, thin: 19, subB: 21, subJ: 22, oh: 23, dep: 24, hpp: 25, min: 27, buka: 28, key: 30, rb: 31 };
  BP.row(5, "", "A. PARAMETER");
  BP.row(bpRows.prod, "", "Produktivitas regu (m2/hari)");
  BP.row(bpRows.orang, "", "Orang per regu");
  BP.row(bpRows.solar, "", "Solar kompresor ltr/hari");
  BP.row(bpRows.jasa, "", "Jasa pemborong (jasa saja)");
  BP.row(bpRows.tk, "", "Tenaga kerja internal");
  BP.row(bpRows.pasir, "", "Pasir blasting");
  BP.row(bpRows.sol, "", "Solar kompresor / pompa");
  BP.row(bpRows.komp, "", "Kompresor (sewa ekuivalen)");
  BP.row(bpRows.nozzle, "", "Nozzle blasting (umur 9.000 m2)");
  BP.row(bpRows.apd, "", "APD (kaca mata, sarung tangan)");
  BP.row(bpRows.cat, "", "Cat (disediakan galangan)");
  BP.row(bpRows.thin, "", "Thinner");
  BP.row(bpRows.subB, "", "Subtotal bahan & consumable");
  BP.row(bpRows.subJ, "", "Subtotal jasa, tenaga & alat");
  BP.row(bpRows.oh, "", "Overhead galangan");
  BP.row(bpRows.dep, "", "Depresiasi aset");
  BP.row(bpRows.hpp, "", "HPP PER m2");
  BP.row(bpRows.min, "", "Harga jual - rendah");
  BP.row(bpRows.buka, "", "HARGA JUAL BUKA");
  BP.row(bpRows.key, "", "Kunci pencarian pembanding");
  BP.row(bpRows.rb, "", "Median pembanding (Rp/m2)");
  bp.forEach((j, i) => {
    const c = colLetter(2 + i);
    const x = (k: number) => k + 1;
    const set = (row: number, v: Cell) => BP.set(row, 2 + i, v);
    BP.set(4, 2 + i, j.nama);
    set(bpRows.prod, j.prod);
    set(bpRows.orang, j.orang);
    set(bpRows.solar, j.solar || null);
    set(bpRows.jasa, j.jasa ? `=${j.jasa}*(1+IDX_PEMBORONG)` : null);
    set(bpRows.tk, j.orang ? `=${c}${x(bpRows.orang)}*TK_HARI/${c}${x(bpRows.prod)}` : null);
    set(bpRows.pasir, j.pasir ? `=${j.pasir}*HM_PASIR` : null);
    set(bpRows.sol, j.solar ? `=${c}${x(bpRows.solar)}/${c}${x(bpRows.prod)}*SOLAR` : null);
    set(bpRows.komp, j.solar ? `=HM_SEWAKOMP/${c}${x(bpRows.prod)}` : null);
    set(bpRows.nozzle, j.pasir ? "=HM_NOZ/9000" : null);
    set(bpRows.apd, "=(50*HM_KMT+100*HM_STG)/3000");
    set(bpRows.cat, j.cat ? `=${j.catPrice}` : null);
    set(bpRows.thin, j.thin ? `=${j.thin}*HM_THIN` : null);
    set(bpRows.subB, `=SUM(${c}${x(bpRows.pasir)},${c}${x(bpRows.nozzle)},${c}${x(bpRows.apd)},${c}${x(bpRows.cat)},${c}${x(bpRows.thin)})`);
    set(bpRows.subJ, `=SUM(${c}${x(bpRows.jasa)},${c}${x(bpRows.tk)},${c}${x(bpRows.sol)},${c}${x(bpRows.komp)})`);
    set(bpRows.oh, `=OH*(${c}${x(bpRows.subB)}+${c}${x(bpRows.subJ)})`);
    set(bpRows.dep, `=MAX(DEP_FLOOR*(${c}${x(bpRows.subB)}+${c}${x(bpRows.subJ)}+${c}${x(bpRows.oh)}),DEP_ASET*(${c}${x(bpRows.tk)}+${c}${x(bpRows.sol)}+${c}${x(bpRows.komp)}+${c}${x(bpRows.nozzle)}))`);
    set(bpRows.hpp, `=${c}${x(bpRows.subB)}+${c}${x(bpRows.subJ)}+${c}${x(bpRows.oh)}+${c}${x(bpRows.dep)}`);
    set(bpRows.min, `=ROUNDUP(${c}${x(bpRows.subB)}*UPLIFT+(${c}${x(bpRows.subJ)}+${c}${x(bpRows.oh)}+${c}${x(bpRows.dep)})*(1+MARGIN_C1),-2)`);
    set(bpRows.buka, `=ROUNDUP(${c}${x(bpRows.subB)}*UPLIFT+(${c}${x(bpRows.subJ)}+${c}${x(bpRows.oh)}+${c}${x(bpRows.dep)})*(1+MARGIN_C2),-2)`);
    set(bpRows.key, j.key || null);
    set(bpRows.rb, j.key ? { "sekrap | m2": 8000, "cuci air tawar | m2": 7500, "blasting | m2": 72500, "pengecatan bottom | m2": 24000 }[j.key] ?? null : null);
    const comps: Job["comps"] = [
      [bpRows.jasa, "Jasa vendor", "Jasa pemborong (jasa saja)", "Tarif pemborong × indeks."],
      [bpRows.tk, "Tenaga kerja", "Tenaga kerja internal", "Orang per regu × tarif harian ÷ produktivitas."],
      [bpRows.pasir, "Consumable", "Pasir blasting", "Sak per m² × harga pasir."],
      [bpRows.sol, "Alat & energi", "Solar kompresor / pompa", "Liter solar per hari ÷ produktivitas × harga solar aktif."],
      [bpRows.komp, "Alat & energi", "Kompresor (sewa ekuivalen)", "Sewa per hari ÷ produktivitas."],
      [bpRows.nozzle, "Consumable", "Nozzle blasting (umur 9.000 m2)", "Harga nozzle ÷ umur pakai."],
      [bpRows.apd, "Consumable", "APD (kaca mata, sarung tangan)", "Alokasi per m²."],
      [bpRows.cat, "Material", "Cat (disediakan galangan)", "Norma liter × harga cat."],
      [bpRows.thin, "Consumable", "Thinner", "Rasio terhadap volume cat."],
      [bpRows.oh, "Overhead", "Overhead galangan", "Subtotal biaya langsung × overhead."],
      [bpRows.dep, "Depresiasi", "Depresiasi aset", "MAX(batas bawah × HPP; persen × biaya pemakai aset)."],
    ].map(([row, grp, name, why]) => ({ grp: grp as string, name: name as string, why: why as string, f: `'10 HPP B&P'!{c}${(row as number) + 1}` }));
    jobs.push({
      kode: j.kode,
      kategori: "Blasting & painting",
      pekerjaan: j.nama,
      spes: "per m2 permukaan",
      sat: "m2",
      key: j.key,
      comps: comps.map((cc) => ({ ...cc, f: cc.f.replace("{c}", c) })),
    });
  });

  // — Replating (per kg plat)
  const RP = new G("11 HPP REPLATING", 11);
  calcs.push(RP);
  RP.row(4, "No", "Komponen", "Replating plat baru TONGKANG - non class (kg)", "Replating plat baru TB/SPOB - KI/BKI (kg)");
  RP.row(5, "", "Material plat (+ sisa potong)");
  RP.row(6, "", "Elektroda");
  RP.row(7, "", "Gas potong & pemanasan");
  RP.row(8, "", "Jasa pemborong replating");
  RP.row(9, "", "Overhead galangan");
  RP.row(10, "", "Depresiasi aset");
  RP.row(11, "", "HPP PER kg");
  RP.row(13, "", "Harga jual - rendah");
  RP.row(14, "", "HARGA JUAL BUKA");
  [
    { kode: "RP-01", nama: "Replating plat baru TONGKANG - non class", elek: 0.0367, gas: 1433, jasa: 5425 },
    { kode: "RP-05", nama: "Replating plat baru TB/SPOB - KI/BKI", elek: 0.0694, gas: 2813, jasa: 9614 },
  ].forEach((j, i) => {
    const c = colLetter(2 + i);
    RP.set(4, 2 + i, j.nama);
    RP.set(5, 2 + i, `=HM_PL_A*(1+WASTE_BG)`);
    RP.set(6, 2 + i, `=${j.elek}*HM_ELEK`);
    RP.set(7, 2 + i, `=${j.gas}*(1+IDX_GAS)`);
    RP.set(8, 2 + i, `=${j.jasa}*(1+IDX_PEMBORONG)`);
    RP.set(9, 2 + i, `=OH*SUM(${c}6:${c}9)`);
    RP.set(10, 2 + i, `=MAX(DEP_FLOOR*SUM(${c}6:${c}10),DEP_ASET*${c}9)`);
    RP.set(11, 2 + i, `=SUM(${c}6:${c}11)`);
    RP.set(13, 2 + i, `=ROUNDUP(${c}6*UPLIFT+(SUM(${c}7:${c}11))*(1+MARGIN_C1),-2)`);
    RP.set(14, 2 + i, `=ROUNDUP(${c}6*UPLIFT+(SUM(${c}7:${c}11))*(1+MARGIN_C2),-2)`);
    const c2 = (r: number) => `'11 HPP REPLATING'!${c}${r}`;
    jobs.push({
      kode: j.kode, kategori: "Replating & konstruksi", pekerjaan: j.nama, spes: "per kg plat terpasang", sat: "kg", key: "",
      comps: [
        { grp: "Material", name: "Material plat (+ sisa potong)", why: "Harga plat per kg × (1 + sisa potong).", f: c2(6) },
        { grp: "Consumable", name: "Elektroda", why: "Norma kg elektroda × harga elektroda.", f: c2(7) },
        { grp: "Consumable", name: "Gas potong & pemanasan", why: "Norma gas hasil kalibrasi × indeks gas.", f: c2(8) },
        { grp: "Jasa vendor", name: "Jasa pemborong replating", why: "Tarif pemborong × indeks.", f: c2(9) },
        { grp: "Overhead", name: "Overhead galangan", why: "Subtotal biaya langsung × overhead.", f: c2(10) },
        { grp: "Depresiasi", name: "Depresiasi aset", why: "MAX(batas bawah × HPP; persen × biaya aset).", f: c2(11) },
      ],
    });
  });

  // — Docking & layanan (tenaga kerja + solar)
  const DK = new G("15 HPP DOCKING", 15);
  calcs.push(DK);
  DK.row(4, "No", "Komponen", "Docking - undocking (jam kerja)", "Asistensi tali temali & ganjal", "Suplai listrik 16A 380V per hari");
  DK.row(5, "", "Orang");
  DK.row(6, "", "Jam kerja");
  DK.row(7, "", "Tenaga kerja");
  DK.row(8, "", "Solar genset / alat");
  DK.row(9, "", "Consumable & APD");
  DK.row(10, "", "Overhead galangan");
  DK.row(11, "", "Depresiasi aset");
  DK.row(12, "", "HPP PER SATUAN");
  DK.row(14, "", "Harga jual - rendah");
  DK.row(15, "", "HARGA JUAL BUKA");
  [
    { kode: "DK-TB-N", nama: "Docking - undocking (Normal, jam kerja)", sat: "paket", orang: 14, jam: 7, solar: 180, apd: 600000 },
    { kode: "DK-TB-A", nama: "Asistensi tali temali dari darat & persiapan ganjal", sat: "paket", orang: 4, jam: 7, solar: 45, apd: 150000 },
    { kode: "LU-72", nama: "Suplai listrik 16A 380V selama di dock & sandar", sat: "hari", orang: 0, jam: 0, solar: 5.6, apd: 0 },
  ].forEach((j, i) => {
    const c = colLetter(2 + i);
    DK.set(4, 2 + i, j.nama);
    DK.set(5, 2 + i, j.orang);
    DK.set(6, 2 + i, j.jam);
    DK.set(7, 2 + i, j.orang ? `=${c}6*${c}7*TK_JAM` : null);
    DK.set(8, 2 + i, `=${j.solar}*SOLAR`);
    DK.set(9, 2 + i, j.apd ? `=${j.apd}*(1+IDX_LAIN)` : null);
    DK.set(10, 2 + i, `=OH*SUM(${c}8:${c}10)`);
    DK.set(11, 2 + i, `=MAX(DEP_FLOOR*SUM(${c}8:${c}11),DEP_ASET*(${c}8+${c}9))`);
    DK.set(12, 2 + i, `=SUM(${c}8:${c}12)`);
    DK.set(14, 2 + i, `=ROUNDUP(${c}10*UPLIFT+SUM(${c}8:${c}9,${c}11:${c}12)*(1+MARGIN_C1),-2)`);
    DK.set(15, 2 + i, `=ROUNDUP(${c}10*UPLIFT+SUM(${c}8:${c}9,${c}11:${c}12)*(1+MARGIN_C2),-2)`);
    const c2 = (r: number) => `'15 HPP DOCKING'!${c}${r}`;
    jobs.push({
      kode: j.kode, kategori: j.kode.startsWith("LU") ? "Layanan umum dock" : "Docking", pekerjaan: j.nama, spes: "", sat: j.sat, key: "",
      comps: [
        ...(j.orang ? [{ grp: "Tenaga kerja", name: "Tenaga kerja internal", why: "Orang × jam × tarif per jam.", f: c2(8) }] : []),
        { grp: "Alat & energi", name: "Solar genset / alat", why: "Liter solar × harga solar aktif.", f: c2(9) },
        ...(j.apd ? [{ grp: "Consumable", name: "Consumable & APD", why: "Alokasi per paket × indeks.", f: c2(10) }] : []),
        { grp: "Overhead", name: "Overhead galangan", why: "Subtotal biaya langsung × overhead.", f: c2(11) },
        { grp: "Depresiasi", name: "Depresiasi aset", why: "MAX(batas bawah × HPP; persen × biaya aset).", f: c2(12) },
      ],
    });
  });

  // — Vendor all-in
  const VD = new G("17 HPP ALL-IN VENDOR", 17);
  calcs.push(VD);
  VD.row(4, "No", "Komponen", "Overhaul pompa", "Service gate valve", "Shaft alignment", "UT thickness gauging");
  VD.row(5, "", "Harga vendor");
  VD.row(6, "", "Overhead galangan");
  VD.row(7, "", "HPP PER SATUAN");
  VD.row(9, "", "Harga jual - rendah");
  VD.row(10, "", "HARGA JUAL BUKA");
  [
    { kode: "VM-01", nama: "Overhaul pompa", sat: "unit", cat: "Vendor all-in - Machinery, pompa, elektrik, alignment", p: 18500000 },
    { kode: "VV-01", nama: "Service gate valve", sat: "pcs", cat: "Vendor all-in - Service valve & strainer", p: 1250000 },
    { kode: "VM-02", nama: "Shaft alignment", sat: "ls", cat: "Vendor all-in - Machinery, pompa, elektrik, alignment", p: 9800000 },
    { kode: "VU-01", nama: "UT thickness gauging", sat: "titik", cat: "Vendor all-in - UT / NDT / kalibrasi", p: 38000 },
  ].forEach((j, i) => {
    const c = colLetter(2 + i);
    VD.set(4, 2 + i, j.nama);
    VD.set(5, 2 + i, `=${j.p}*(1+IDX_VENDOR)`);
    VD.set(6, 2 + i, `=OH*${c}6`);
    VD.set(7, 2 + i, `=${c}6+${c}7`);
    VD.set(9, 2 + i, `=ROUNDUP(${c}8*(1+MARGIN_V1),-2)`);
    VD.set(10, 2 + i, `=ROUNDUP(${c}8*(1+MARGIN_V2),-2)`);
    const c2 = (r: number) => `'17 HPP ALL-IN VENDOR'!${c}${r}`;
    jobs.push({
      kode: j.kode, kategori: j.cat, pekerjaan: j.nama, spes: "all-in vendor", sat: j.sat, key: "", vendor: true,
      comps: [
        { grp: "Jasa vendor", name: "Harga vendor all-in", why: "Harga vendor × indeks vendor.", f: c2(6) },
        { grp: "Overhead", name: "Overhead galangan", why: "Harga vendor × overhead.", f: c2(7) },
      ],
    });
  });

  /* ── pembanding pasar ── */
  const RB = new G("20 PEMBANDING RB", 20);
  RB.row(3, "Kunci", "Item", "Jumlah proyek", "Median");
  const rb: [string, string, number, number][] = [
    ["sekrap | m2", "Sekrap bagian bawah air", 23, 8000],
    ["cuci air tawar | m2", "Cuci air tawar", 15, 7500],
    ["blasting | m2", "Sandblasting bottom sampai waterline", 26, 72500],
    ["pengecatan bottom | m2", "Pengecetan bottom", 18, 24000],
  ];
  rb.forEach((x, i) => RB.row(4 + i, x[0], x[1], x[2], x[3]));
  nm("RB_KEY", RB, 4, 0, 3 + rb.length);
  nm("RB_N", RB, 4, 2, 3 + rb.length);

  /* ── DB_HARGA & DB_DETAIL ── */
  const DB = new G("DB_HARGA", 100);
  const DD = new G("DB_DETAIL", 101);
  DB.row(3, "Kode", "Kategori", "Pekerjaan", "Spesifikasi / varian", "Satuan", "HPP", "HARGA MINIMUM", "Harga jual buka", "RB median", "Jml proyek", "Rasio", "Pembanding dipakai?", "Batas atas pasar", "Harga pasar bersaing", "HARGA JUAL ACUAN", "Markup", "STATUS", "Keyakinan", "Catatan", "Sumber HPP", "Label", "HPP baseline", "Δ HPP", "Acuan baseline", "Δ acuan", "Margin minimum", "Cek", "Jenis pembanding", "Kredit", "Beban netto", "Buka bruto");
  DD.row(0, "Kode", "Kelompok", "Komponen", "Biaya per satuan", "Penjelasan", "Rumus sumber", "Lokasi sumber");
  /** Nomor baris A1 hasil HPP / minimum / buka / kunci / median per sheet hitung. */
  const LAYOUT: Record<string, { g: G; hpp: number; min: number; buka: number; key: number; rb: number }> = {
    "10 HPP B&P": { g: BP, hpp: bpRows.hpp + 1, min: bpRows.min + 1, buka: bpRows.buka + 1, key: bpRows.key + 1, rb: bpRows.rb + 1 },
    "11 HPP REPLATING": { g: RP, hpp: 12, min: 14, buka: 15, key: 0, rb: 0 },
    "15 HPP DOCKING": { g: DK, hpp: 13, min: 15, buka: 16, key: 0, rb: 0 },
    "17 HPP ALL-IN VENDOR": { g: VD, hpp: 8, min: 10, buka: 11, key: 0, rb: 0 },
  };
  const calcOf = (kode: string) => {
    const job = jobs.find((j) => j.kode === kode)!;
    for (const [name, L] of Object.entries(LAYOUT)) {
      const col = L.g.rows[4]?.findIndex((v, i) => i >= 2 && v === job.pekerjaan) ?? -1;
      if (col >= 0) return { g: name, col, rHpp: L.hpp, rMin: L.min, rBuka: L.buka, rKey: L.key, rRb: L.rb };
    }
    throw new Error("kode tidak ditemukan: " + kode);
  };
  let dr = 1;
  jobs.forEach((j, i) => {
    const r = 4 + i;
    const n = r + 1;
    const k = calcOf(j.kode);
    const c = colLetter(k.col);
    const q = `'${k.g}'!`;
    const keyRef = k.rKey ? `${q}${c}${k.rKey}` : null;
    const rbRef = k.rRb ? `${q}${c}${k.rRb}` : null;
    DB.row(r, j.kode, j.kategori, j.pekerjaan, j.spes, j.sat,
      `=${q}${c}${k.rHpp}`,
      `=IF(N(F${n})=0,"",ROUNDUP(F${n}*(1+Z${n}),IF(F${n}<100000,-2,-3)))`,
      `=${q}${c}${k.rBuka}`,
      rbRef ? `=IF(N(${rbRef})=0,"",${rbRef})` : `=""`,
      keyRef ? `=IFERROR(INDEX(RB_N,MATCH(${keyRef},RB_KEY,0)),0)` : 0,
      `=IF(OR(I${n}="",N(F${n})=0),"",I${n}/F${n})`,
      `=IF(I${n}="","TIDAK ADA",IF(OR(AND(AB${n}="ITEM",J${n}>=MIN_PROYEK_KUAT),AND(K${n}<=RASIO_MAX,K${n}>=1/RASIO_MAX)),"YA","TIDAK - beda lingkup"))`,
      `=IF(L${n}="YA",ROUNDDOWN(I${n}*(1+TOL_RB),IF(I${n}<100000,-2,-3)),"")`,
      `=IF(L${n}="YA",ROUNDDOWN(I${n}*(1-DISK_RB),IF(I${n}<100000,-2,-3)),"")`,
      `=IF(N(F${n})=0,"",IF(L${n}<>"YA",MAX(G${n},H${n}),MAX(G${n},MIN(MAX(H${n},N${n}),M${n}))))`,
      `=IF(N(F${n})=0,"",O${n}/F${n}-1)`,
      `=IF(N(F${n})=0,"-",IF(L${n}="TIDAK ADA","PASS - cost-plus",IF(L${n}<>"YA","PASS - cost-plus (RB beda lingkup)",IF(G${n}>M${n},"TINJAU - di atas pasar","PASS - harga pasar"))))`,
      `=IF(I${n}="","-",IF(J${n}>=MIN_PROYEK_KUAT,"KUAT",IF(J${n}>=2,"SEDANG","LEMAH")))`,
      "",
      `${k.g}!${c}${k.rHpp}`,
      `=A${n}&" | "&C${n}&" | "&D${n}&" ("&E${n}&")"`,
      null, `=IF(OR(N(V${n})=0,N(F${n})=0),"",F${n}/V${n}-1)`,
      null, `=IF(OR(N(X${n})=0,N(O${n})=0),"",O${n}/X${n}-1)`,
      j.vendor ? "=MARGIN_V1" : "=MARGIN_C1",
      `=IF(N(F${n})=0,1,IF(Q${n}="PASS - harga pasar",IF(AND(O${n}>=G${n},O${n}<=M${n}),0,1),IF(O${n}>=G${n},0,1)))`,
      "ITEM", 0, `=F${n}-AC${n}`, `=H${n}+AC${n}`);
    j.comps.forEach((cmp) => {
      const loc = cmp.f;
      DD.row(dr++, j.kode, cmp.grp, cmp.name, `=${loc}`, cmp.why, "Nilai dari sheet hitung", loc);
    });
  });

  /* ── rakit ── */
  const wb = new Workbook();
  wb.todayFixed = 46363;
  const all = [P, Q, H, ...calcs, RB, DB, DD];
  all.forEach((g) => wb.ingestSheet(g.api()));
  wb.ingestNames(
    names.map((n) => ({
      name: n.name,
      range: { sheetId: n.g.id, startRowIndex: n.r, endRowIndex: (n.r1 ?? n.r) + 1, startColumnIndex: n.c, endColumnIndex: n.c + 1 },
    })),
  );

  // baseline periode sebelumnya (96–99% dari nilai sekarang) agar kolom Δ terisi
  const db = wb.sheet("DB_HARGA")!;
  jobs.forEach((_, i) => {
    const r = 4 + i;
    const hpp = wb.cell("DB_HARGA", r, 5);
    const ac = wb.cell("DB_HARGA", r, 14);
    if (typeof hpp === "number") db.set(r, 21, { v: hpp * (0.96 + (i % 4) * 0.01) });
    if (typeof ac === "number") db.set(r, 23, { v: Math.round(ac * (i % 3 === 0 ? 0.98 : 1)) });
  });
  wb.reset();
  return wb;
}

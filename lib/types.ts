/* Domain types — satu bahasa untuk ke-4 spreadsheet. */

export type SourceKey = "hpp" | "staff" | "accurate" | "scoring" | "panel";

export interface SourceStatus {
  key: SourceKey;
  name: string;
  role: string;
  mode: "live" | "demo" | "error";
  error?: string;
  fetchedAt: string; // ISO
  sheets: string[];
  url?: string;
}

/* ───────── Accurate Live ───────── */
export interface Material {
  key: string;
  kode: string;
  nama: string;
  kategori: string;
  satuan: string;
  harga: number;
  tgl: string | null;
  vendor: string;
  sumber: "Accurate" | "Manual" | string;
  hargaSebelum: number | null;
  tglSebelum: string | null;
  perubahan: number | null; // fraksi, 0.12 = +12%
  min12: number | null;
  avg12: number | null;
  max12: number | null;
  vendorTermurah: string;
  jumlahBeli: number;
  umurHari: number | null;
  status: string;
  stok: number | null;
}

export interface Purchase {
  tgl: string;
  noFaktur: string;
  vendor: string;
  kode: string;
  nama: string;
  qty: number;
  satuan: string;
  harga: number;
  total: number;
}

export interface StockRow {
  kode: string;
  nama: string;
  gudang: string;
  stok: number;
  satuan: string;
  nilai: number;
}

/* ───────── Kalkulator HPP ───────── */
export interface Job {
  kode: string;
  pekerjaan: string;
  spesifikasi: string;
  kategori: string;
  satuan: string;
  hpp: number | null;
  minimum: number | null;
  buka: number | null;
  acuan: number | null;
  markup: number | null; // fraksi
  rb: number | null;
  nRb: number | null;
  batasPasar: number | null;
  deltaHpp: number | null; // fraksi
  status: string;
  keyakinan: string;
}

export interface MarketPrice {
  no: number;
  tanggal: string;
  jenis: string;
  penyedia: string;
  lokasi: string;
  item: string;
  satuan: string;
  harga: number;
  kodeHpp: string;
  setara: number;
  keyakinan: string;
  dipakai: boolean;
  url: string;
  catatan: string;
}

export interface PricePeriod {
  id: string;
  mulai: string;
  sampai: string;
  disetujui: string;
  status: string;
  jumlah: number;
  diterbitkan: string;
  catatan: string;
}

/* ───────── Staff Workspace ───────── */
export interface PublishedPrice {
  kode: string;
  kategori: string;
  pekerjaan: string;
  spesifikasi: string;
  satuan: string;
  minimum: number;
  acuan: number;
}

export interface EstimateArchive {
  waktu: string;
  oleh: string;
  kapal: string;
  owner: string;
  jenis: string;
  L: number;
  B: number;
  D: number;
  bottom: number;
  topside: number;
  hari: number;
  replating: number;
  acuan: number;
  minimum: number;
  hpp: number | null;
  bottomAktual: number | null;
  hariAktual: number | null;
}

export interface GroupCoef {
  grup: "TUG" | "BARGE";
  k: number;
  tau: number;
  s: number;
  N: number;
  bwh: number;
  rasioBot: number;
  rasioTop: number;
  zincA: number;
  zincB: number;
  hariDasar: number;
  hariPerTon: number;
  dLo: number;
  dHi: number;
  sandar: number;
  airPerHari: number;
  limbahPerM2: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  n: number;
  mape: number;
  mape90: number;
  mapeTop: number;
  lMin: number;
  lMax: number;
}

export interface CalibrationShip {
  kapal: string;
  tipe: string;
  grup: "TUG" | "BARGE";
  L: number;
  B: number;
  D: number;
  bottomRb: number;
  hariRb: number | null;
  replatingRb: number | null;
  nilaiRb: number | null;
}

export interface RbMedian {
  kode: string;
  uraian: string;
  satuan: string;
  tb: number;
  tongkang: number;
}

export interface WorkloadModel {
  coef: Record<"TUG" | "BARGE", GroupCoef>;
  rbMedians: RbMedian[];
  calibration: CalibrationShip[];
}

/* ───────── Smart Client Scoring ───────── */
export interface Project {
  no: number;
  client: string; // nama baku
  contact: string;
  email: string;
  telp: string;
  alamat: string;
  fleet: number | null;
  kapal: string;
  jenisKapal: string;
  klass: string;
  statusDocking: string; // SS / IS / AS ...
  periode: string;
  naikDock: string | null;
  turunDock: string | null;
  finish: string | null;
  durasiPlan: number | null;
  nilai: number;
  margin: number | null; // persen (19.9)
  survey: string;
  top: string;
  telatBayar: number | null;
  tipe: string;
  statusProject: string;
  tahun: number | null;
  kodeKapal: string;
  tglSelesai: string | null;
  tglAcuan: string | null;
}

export interface ClientScore {
  client: string;
  slug: string;
  tipe: "NEW" | "REPEATED" | string;
  jumlahProject: number;
  totalNilai: number;
  first: string | null;
  last: string | null;
  lama: number | null;
  fleet: number | null;
  kontribusi: number | null; // persen
  margin: number | null; // persen
  telatBayar: number | null;
  commercial: number | null;
  credibility: number | null;
  technical: number | null;
  skorNew: number | null;
  revenue: number | null;
  payment: number | null;
  operational: number | null;
  relationship: number | null;
  value: number | null;
  skorRepeated: number | null;
  final: number;
  level: string;
  rank: number | null;
  hariSejak: number | null;
  r: number | null;
  f: number | null;
  m: number | null;
  segmen: string;
  rekomendasi: string;
  alert: string;
}

export interface PipelineShip {
  kodeKapal: string;
  kapal: string;
  client: string;
  slug: string;
  level: string;
  jenis: string;
  terakhir: string;
  prediksi: string;
  sisaHari: number;
  intervalBulan: number;
  jumlahDocking: number;
  statusTerakhir: string;
  nilaiTerakhir: number;
  prioritas: "lewat" | "90" | "180" | "aman";
}

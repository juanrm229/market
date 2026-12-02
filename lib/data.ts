import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SOURCES, batchGet, isLive, sheetUrl } from "./google";
import { bool, date, findHeaderRow, frac, int, num, pick, slugify, str, table, type Cell } from "./parse";
import type {
  CalibrationShip,
  ClientScore,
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
  SourceKey,
  SourceStatus,
  StockRow,
  WorkloadModel,
} from "./types";
import {
  demoArchive,
  demoJobs,
  demoMarket,
  demoMaterials,
  demoPeriods,
  demoProjects,
  demoPublished,
  demoWorkload,
} from "./demo/data";
import { buildPipeline, scoreClients } from "./engine/scoring";

const todayDate = () => new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");

function status(key: SourceKey, mode: SourceStatus["mode"], error?: string): SourceStatus {
  return {
    key,
    name: SOURCES[key].name,
    role: SOURCES[key].role,
    mode,
    error,
    fetchedAt: new Date().toISOString(),
    sheets: SOURCES[key].sheets,
    url: sheetUrl(key),
  };
}

async function load<T>(key: SourceKey, live: () => Promise<T>, demo: () => T): Promise<T & { status: SourceStatus }> {
  if (!isLive(key)) return { ...demo(), status: status(key, "demo") };
  try {
    return { ...(await live()), status: status(key, "live") };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[sheets:${key}]`, msg);
    return { ...demo(), status: status(key, "error", msg) };
  }
}

const pctOrNull = (v: Cell) => {
  const n = num(v);
  if (n === null) return null;
  return Math.abs(n) <= 1.5 && typeof v === "number" ? n * 100 : n;
};

/* ═════════════ ACCURATE LIVE ═════════════ */
export async function getMaterialData() {
  "use cache";
  cacheLife("sheet");
  cacheTag("accurate");
  return load(
    "accurate",
    async () => {
      const [ha, rh, sg] = await batchGet("accurate", ["'HARGA AKTUAL'!A1:X", "'RIWAYAT HARGA'!A1:K", "'STOK GUDANG'!A1:G"]);
      const materials: Material[] = table(ha, findHeaderRow(ha, "Nama material"))
        .map((r) => {
          const kode = str(pick(r, "Kode Accurate"));
          const nama = str(pick(r, "Nama material"));
          return {
            key: str(pick(r, "key")) || (kode ? `K:${kode}` : `N:${nama}`),
            kode,
            nama,
            kategori: str(pick(r, "Kategori")) || "Lainnya",
            satuan: str(pick(r, "Satuan")),
            harga: num(pick(r, "Harga aktual")) ?? 0,
            tgl: date(pick(r, "Tgl harga")),
            vendor: str(pick(r, "Vendor")),
            sumber: str(pick(r, "Sumber")),
            hargaSebelum: num(pick(r, "Harga sebelumnya")),
            tglSebelum: date(pick(r, "Tgl harga sebelumnya")),
            perubahan: frac(pick(r, "Perubahan")),
            min12: num(pick(r, "Termurah 12 bln")),
            avg12: num(pick(r, "Rata-rata 12 bln")),
            max12: num(pick(r, "Termahal 12 bln")),
            vendorTermurah: str(pick(r, "Vendor termurah")),
            jumlahBeli: int(pick(r, "Jumlah beli")),
            umurHari: num(pick(r, "Umur harga (hari)")),
            status: str(pick(r, "Status harga")),
            stok: num(pick(r, "Stok Accurate")),
          } satisfies Material;
        })
        .filter((m) => m.nama && m.harga > 0);
      const purchases: Purchase[] = table(rh, findHeaderRow(rh, "No faktur"))
        .map((r) => ({
          tgl: date(pick(r, "Tgl faktur")) ?? "",
          noFaktur: str(pick(r, "No faktur")),
          vendor: str(pick(r, "Vendor")),
          kode: str(pick(r, "Kode")),
          nama: str(pick(r, "Nama barang")),
          qty: num(pick(r, "Qty")) ?? 0,
          satuan: str(pick(r, "Satuan")),
          harga: num(pick(r, "Harga satuan")) ?? 0,
          total: num(pick(r, "Total")) ?? 0,
        }))
        .filter((p) => p.tgl)
        .sort((a, b) => b.tgl.localeCompare(a.tgl));
      const stock: StockRow[] = table(sg, findHeaderRow(sg, "Gudang"))
        .map((r) => ({
          kode: str(pick(r, "Kode")),
          nama: str(pick(r, "Nama barang")),
          gudang: str(pick(r, "Gudang")),
          stok: num(pick(r, "Stok")) ?? 0,
          satuan: str(pick(r, "Satuan")),
          nilai: num(pick(r, "Nilai stok")) ?? 0,
        }))
        .filter((s) => s.kode);
      return { materials, purchases, stock };
    },
    () => demoMaterials(todayDate()),
  );
}

/* ═════════════ KALKULATOR HPP ═════════════ */
export async function getJobData() {
  "use cache";
  cacheLife("sheet");
  cacheTag("hpp");
  return load(
    "hpp",
    async () => {
      const [db, mk, tr] = await batchGet("hpp", ["'DATABASE HPP'!B1:S", "'HARGA GALANGAN KALTIM'!B1:P", "'TERBIT_REGISTER'!A1:I"]);
      const jobs: Job[] = table(db, findHeaderRow(db, "HPP / SAT"))
        .map((r) => ({
          kode: str(pick(r, "KODE")),
          pekerjaan: str(pick(r, "PEKERJAAN")),
          spesifikasi: str(pick(r, "SPESIFIKASI / VARIAN")),
          kategori: str(pick(r, "KATEGORI")),
          satuan: str(pick(r, "SAT")),
          hpp: num(pick(r, "HPP / SAT")),
          minimum: num(pick(r, "MINIMUM")),
          buka: num(pick(r, "HARGA BUKA")),
          acuan: num(pick(r, "HARGA ACUAN")),
          markup: frac(pick(r, "MARKUP")),
          rb: num(pick(r, "RB 2026")),
          nRb: num(pick(r, "n RB")),
          batasPasar: num(pick(r, "BATAS PASAR")),
          deltaHpp: frac(pick(r, "Δ HPP")),
          status: str(pick(r, "STATUS")),
          keyakinan: str(pick(r, "KEYAKINAN")),
        }))
        .filter((j) => /^[A-Z]{1,4}-/.test(j.kode));
      const market: MarketPrice[] = table(mk, findHeaderRow(mk, "Kode HPP"))
        .map((r) => ({
          no: int(pick(r, "No")),
          tanggal: str(pick(r, "Tanggal / tahun")),
          jenis: str(pick(r, "Jenis sumber")),
          penyedia: str(pick(r, "Galangan / penyedia")),
          lokasi: str(pick(r, "Lokasi")),
          item: str(pick(r, "Item (seperti di sumber)")),
          satuan: str(pick(r, "Satuan sumber")),
          harga: num(pick(r, "Harga sumber (Rp)")) ?? 0,
          kodeHpp: str(pick(r, "Kode HPP")),
          setara: num(pick(r, "Harga setara (Rp / satuan HPP)")) ?? 0,
          keyakinan: str(pick(r, "Keyakinan")),
          dipakai: bool(pick(r, "Dipakai?")),
          url: str(pick(r, "Sumber (URL)")),
          catatan: str(pick(r, "Catatan")),
        }))
        .filter((m) => m.item && m.harga > 0);
      const periods: PricePeriod[] = table(tr, 0)
        .map((r) => ({
          id: str(pick(r, "ID periode")),
          mulai: date(pick(r, "Berlaku mulai")) ?? str(pick(r, "Berlaku mulai")),
          sampai: date(pick(r, "Berlaku sampai")) ?? str(pick(r, "Berlaku sampai")),
          disetujui: str(pick(r, "Disetujui oleh")),
          status: str(pick(r, "Status")),
          jumlah: int(pick(r, "Jumlah item")),
          diterbitkan: date(pick(r, "Diterbitkan")) ?? str(pick(r, "Diterbitkan")),
          catatan: str(pick(r, "Catatan")),
        }))
        .filter((p) => p.id);
      return { jobs, market, periods };
    },
    () => ({ jobs: demoJobs(), market: demoMarket(), periods: demoPeriods() }),
  );
}

/* ═════════════ STAFF WORKSPACE ═════════════ */
const COEF_KEYS: (keyof GroupCoef)[] = [
  "grup", "k", "tau", "s", "N", "bwh", "rasioBot", "rasioTop", "zincA", "zincB", "hariDasar", "hariPerTon", "dLo", "dHi",
  "sandar", "airPerHari", "limbahPerM2", "p25", "p50", "p75", "p90", "n", "mape", "mape90", "mapeTop", "lMin", "lMax",
];

export async function getStaffData() {
  "use cache";
  cacheLife("sheet");
  cacheTag("staff");
  return load(
    "staff",
    async () => {
      const [dbh, coefRows, opt, cal, arsip] = await batchGet("staff", [
        "'DB_HARGA'!A1:U",
        "'W3 DATA WORKLOAD'!B6:AC8",
        "'W3 DATA WORKLOAD'!B25:F60",
        "'W3 DATA WORKLOAD'!B128:W200",
        "'ARSIP ESTIMASI'!A1:T",
      ]);
      const published: PublishedPrice[] = table(dbh, findHeaderRow(dbh, "Kode"))
        .map((r) => ({
          kode: str(pick(r, "Kode")),
          kategori: str(pick(r, "Kategori")),
          pekerjaan: str(pick(r, "Pekerjaan")),
          spesifikasi: str(pick(r, "Spesifikasi / varian")),
          satuan: str(pick(r, "Satuan")),
          minimum: num(pick(r, "HARGA MINIMUM (batas nego)")) ?? 0,
          acuan: num(pick(r, "HARGA JUAL ACUAN")) ?? 0,
        }))
        .filter((p) => /^[A-Z]{1,4}-/.test(p.kode));

      const demo = demoWorkload();
      const coef = { ...demo.coef };
      coefRows.slice(1).forEach((row) => {
        const g = str(row[0]).toUpperCase();
        if (g !== "TUG" && g !== "BARGE") return;
        const c = { grup: g } as GroupCoef;
        COEF_KEYS.slice(1).forEach((k, i) => {
          const v = row[i + 1];
          (c as unknown as Record<string, number>)[k] =
            k === "mape" || k === "mape90" || k === "mapeTop" ? (frac(v) ?? 0) : (num(v) ?? 0);
        });
        coef[g] = c;
      });

      const rbHead = findHeaderRow(opt, "Kode");
      const rbMedians: RbMedian[] = rbHead < 0 ? demo.rbMedians : opt
        .slice(rbHead + 1)
        .filter((r) => /^RB-/.test(str(r[0])))
        .map((r) => ({ kode: str(r[0]), uraian: str(r[1]), satuan: str(r[2]), tb: num(r[3]) ?? 0, tongkang: num(r[4]) ?? 0 }));

      const calHead = findHeaderRow(cal, "Kapal");
      const calibration: CalibrationShip[] = calHead < 0 ? [] : table(cal, calHead)
        .map((r) => ({
          kapal: str(pick(r, "Kapal")),
          tipe: str(pick(r, "Tipe")),
          grup: (str(pick(r, "Grup")).toUpperCase() === "TUG" ? "TUG" : "BARGE") as "TUG" | "BARGE",
          L: num(pick(r, "L (m)")) ?? 0,
          B: num(pick(r, "B (m)")) ?? 0,
          D: num(pick(r, "D (m)")) ?? 0,
          bottomRb: num(pick(r, "Bottom RB (m2)")) ?? 0,
          hariRb: num(pick(r, "Hari dock RB")),
          replatingRb: num(pick(r, "Replating RB (kg)")),
          nilaiRb: num(pick(r, "Nilai RB (Rp)")),
        }))
        .filter((c) => c.kapal && c.L > 0);

      const archive: EstimateArchive[] = table(arsip, findHeaderRow(arsip, "Waktu simpan")).map((r) => ({
        waktu: date(pick(r, "Waktu simpan")) ?? str(pick(r, "Waktu simpan")),
        oleh: str(pick(r, "Disimpan oleh")).replace(/@.*/, ""),
        kapal: str(pick(r, "Kapal")),
        owner: str(pick(r, "Owner")),
        jenis: str(pick(r, "Jenis")),
        L: num(pick(r, "L")) ?? 0,
        B: num(pick(r, "B")) ?? 0,
        D: num(pick(r, "D")) ?? 0,
        bottom: num(pick(r, "Bottom (m2)")) ?? 0,
        topside: num(pick(r, "Topside (m2)")) ?? 0,
        hari: num(pick(r, "Hari dock")) ?? 0,
        replating: num(pick(r, "Replating (kg)")) ?? 0,
        acuan: num(pick(r, "Total ACUAN (Rp)")) ?? 0,
        minimum: num(pick(r, "Total MINIMUM (Rp)")) ?? 0,
        hpp: num(pick(r, "Total HPP (Rp)")),
        bottomAktual: num(pick(r, "Bottom aktual (opname)")),
        hariAktual: num(pick(r, "Hari dock aktual")),
      }));

      const model: WorkloadModel = { coef, rbMedians, calibration: calibration.length ? calibration : demo.calibration };
      return { published, model, archive: archive.reverse() };
    },
    () => {
      const jobs = demoJobs();
      return { published: demoPublished(jobs), model: demoWorkload(), archive: demoArchive(todayDate()) };
    },
  );
}

/* ═════════════ SMART CLIENT SCORING ═════════════ */
export async function getScoringData() {
  "use cache";
  cacheLife("sheet");
  cacheTag("scoring");
  const today = new Date().toISOString().slice(0, 10);
  const result = await load(
    "scoring",
    async () => {
      const [dp, cs] = await batchGet("scoring", ["'DATA PROJECT'!A1:BM", "'CLIENT SCORING'!A1:BO"]);
      const projects: Project[] = table(dp, findHeaderRow(dp, "Perusahaan Client"))
        .map((r) => ({
          no: int(pick(r, "No")),
          client: str(pick(r, "Client (nama baku)")) || str(pick(r, "Perusahaan Client")),
          contact: str(pick(r, "Contact Person")),
          email: str(pick(r, "Email")),
          telp: str(pick(r, "Telp")),
          alamat: str(pick(r, "Alamat")),
          fleet: num(pick(r, "Jumlah Fleet")),
          kapal: str(pick(r, "Project / Nama Kapal")),
          jenisKapal: str(pick(r, "Jenis Kapal")),
          klass: str(pick(r, "Class")),
          statusDocking: str(pick(r, "Status Docking")),
          periode: str(pick(r, "Periode")),
          naikDock: date(pick(r, "Naik Dock")),
          turunDock: date(pick(r, "Turun Dock")),
          finish: date(pick(r, "Finish")),
          durasiPlan: num(pick(r, "Durasi Plan (hari)")),
          nilai: num(pick(r, "Nilai Project (Rp)")) ?? 0,
          margin: pctOrNull(pick(r, "Margin Aktual (%)")),
          survey: str(pick(r, "Survey Kepuasan")),
          top: str(pick(r, "Term of Payment")),
          telatBayar: num(pick(r, "Rata² Telat Bayar (hari)")),
          tipe: str(pick(r, "Tipe saat Project")),
          statusProject: str(pick(r, "Status Project")),
          tahun: num(pick(r, "Tahun")),
          kodeKapal: str(pick(r, "Kode Kapal")),
          tglSelesai: date(pick(r, "Tgl Docking Selesai")),
          tglAcuan: date(pick(r, "Tanggal Acuan")),
        }))
        .filter((p) => p.client);
      const clients: ClientScore[] = table(cs, findHeaderRow(cs, "FINAL SCORE"))
        .map((r) => {
          const client = str(pick(r, "Client"));
          return {
            client,
            slug: slugify(client),
            tipe: str(pick(r, "Tipe")),
            jumlahProject: int(pick(r, "Jumlah Project")),
            totalNilai: num(pick(r, "Total Nilai Project")) ?? 0,
            first: date(pick(r, "Project Pertama")),
            last: date(pick(r, "Project Terakhir")),
            lama: num(pick(r, "Lama Kerjasama (th)")),
            fleet: num(pick(r, "Fleet")),
            kontribusi: pctOrNull(pick(r, "Kontribusi Omset (%)")),
            margin: pctOrNull(pick(r, "Rata² Margin (%)")),
            telatBayar: num(pick(r, "Telat Bayar (hari)")),
            commercial: num(pick(r, "Commercial")),
            credibility: num(pick(r, "Credibility")),
            technical: num(pick(r, "Technical")),
            skorNew: num(pick(r, "SKOR NEW")),
            revenue: num(pick(r, "Revenue")),
            payment: num(pick(r, "Payment")),
            operational: num(pick(r, "Operational")),
            relationship: num(pick(r, "Relationship")),
            value: num(pick(r, "Value")),
            skorRepeated: num(pick(r, "SKOR REPEATED")),
            final: num(pick(r, "FINAL SCORE")) ?? 0,
            level: str(pick(r, "LEVEL")),
            rank: num(pick(r, "Rank")),
            hariSejak: num(pick(r, "Hari sejak project terakhir")),
            r: num(pick(r, "R")),
            f: num(pick(r, "F")),
            m: num(pick(r, "M")),
            segmen: str(pick(r, "Segmen")),
            rekomendasi: str(pick(r, "Perlakuan / Rekomendasi")),
            alert: str(pick(r, "🚨 Alert Otomatis", "Alert Otomatis")).replace(/;\s*$/, ""),
          } satisfies ClientScore;
        })
        .filter((c) => c.client && !c.client.startsWith("#"))
        .sort((a, b) => b.final - a.final);
      return { projects, clients };
    },
    () => {
      const projects = demoProjects(todayDate());
      return { projects, clients: scoreClients(projects, today) };
    },
  );
  return { ...result, pipeline: buildPipeline(result.projects, result.clients, today), today };
}

/* ═════════ Material versi STAFF: harga JUAL dari Staff Workspace / SRC_MATERIAL ═════════
   Sama persis dengan yang dilihat staf di sheet: harga beli × (1 + markup Lead Marketing),
   tanpa vendor. Harga beli tidak pernah dikirim ke browser level Staff/Komersil. */
export async function getStaffMaterial() {
  "use cache";
  cacheLife("sheet");
  cacheTag("staff");
  return load(
    "staff",
    async () => {
      const [rows] = await batchGet("staff", ["'SRC_MATERIAL'!A1:W"]);
      const materials: Material[] = rows
        .map((r) => {
          const kode = str(r[0]);
          const nama = str(r[1]);
          return {
            key: str(r[20]) || (kode ? `K:${kode}` : `N:${nama}`),
            kode, nama, kategori: str(r[2]) || "Lainnya", satuan: str(r[3]),
            harga: num(r[4]) ?? 0, tgl: date(r[5]), vendor: "", sumber: str(r[7]),
            hargaSebelum: num(r[8]), tglSebelum: date(r[9]), perubahan: frac(r[10]),
            min12: num(r[14]), avg12: num(r[16]), max12: num(r[17]), vendorTermurah: "",
            jumlahBeli: int(r[18]), umurHari: num(r[21]), status: str(r[22]), stok: null,
          } satisfies Material;
        })
        .filter((m) => m.nama && m.harga > 0);
      return { materials, markup: null as number | null };
    },
    () => {
      const markup = 0.15;
      const { materials } = demoMaterials(todayDate());
      const r100 = (n: number | null) => (n === null ? null : Math.round((n * (1 + markup)) / 100) * 100);
      return {
        markup,
        materials: materials.map((m) => ({
          ...m, vendor: "", vendorTermurah: "", stok: null,
          harga: r100(m.harga)!, hargaSebelum: r100(m.hargaSebelum), min12: r100(m.min12), avg12: r100(m.avg12), max12: r100(m.max12),
        })),
      };
    },
  );
}

/** Periode terbit versi staf (Staff Workspace / PERIODE). */
export async function getStaffPeriods() {
  "use cache";
  cacheLife("sheet");
  cacheTag("staff");
  return load(
    "staff",
    async () => {
      const [rows] = await batchGet("staff", ["'PERIODE'!A1:G"]);
      const periods: PricePeriod[] = table(rows, 0)
        .map((r) => ({
          id: str(pick(r, "ID periode")),
          mulai: date(pick(r, "Berlaku mulai")) ?? str(pick(r, "Berlaku mulai")),
          sampai: date(pick(r, "Berlaku sampai")) ?? str(pick(r, "Berlaku sampai")),
          disetujui: str(pick(r, "Disetujui oleh")),
          status: str(pick(r, "Status")),
          jumlah: int(pick(r, "Jumlah item")),
          diterbitkan: "",
          catatan: str(pick(r, "Catatan")),
        }))
        .filter((p) => p.id);
      return { periods };
    },
    () => ({ periods: demoPeriods() }),
  );
}

export async function getAllStatus(): Promise<SourceStatus[]> {
  const [a, b, c, d] = await Promise.all([getJobData(), getStaffData(), getMaterialData(), getScoringData()]);
  return [a.status, b.status, c.status, d.status];
}

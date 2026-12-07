import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_INPUT, estimate, priceIndex } from "./estimasi.ts";
import { demoWorkload } from "../demo/data.ts";
import { buildDemoWorkbook } from "../hpp/demo-workbook.ts";
import { readJobs } from "../hpp/model.ts";

function prices() {
  const jobs = readJobs(buildDemoWorkbook());
  return priceIndex(jobs.filter((j) => j.minimum !== null && j.acuan !== null).map((j) => ({ kode: j.kode, kategori: j.kategori, pekerjaan: j.pekerjaan, spesifikasi: j.spesifikasi, satuan: j.satuan, minimum: j.minimum!, acuan: j.acuan! })));
}

test("estimasi: total positif dan acuan >= minimum", () => {
  const r = estimate(DEFAULT_INPUT, demoWorkload(), prices());
  assert.ok(r.total.acuan > 0);
  assert.ok(r.total.acuan >= r.total.minimum);
  assert.ok(r.luas.bottom.pakai > 0);
});

test("estimasi: kapal lebih besar → luasan & hari dock tidak lebih kecil", () => {
  const m = demoWorkload();
  const p = prices();
  const a = estimate(DEFAULT_INPUT, m, p);
  const b = estimate({ ...DEFAULT_INPUT, L: DEFAULT_INPUT.L * 1.5, B: DEFAULT_INPUT.B * 1.2 }, m, p);
  assert.ok(b.luas.bottom.pakai > a.luas.bottom.pakai);
  assert.ok(b.volume.hariDock >= a.volume.hariDock);
});

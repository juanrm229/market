import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDemoWorkbook } from "./demo-workbook.ts";
import { EMPTY_OVERRIDES, applyOverrides, diffSnapshots, readDetail, readParams, snapshot } from "./model.ts";

const wb = buildDemoWorkbook();
const params = readParams(wb);
const base = () => {
  applyOverrides(wb, params, EMPTY_OVERRIDES, null);
  return snapshot(wb, params);
};

test("demo: parameter, consumable dan pekerjaan terbaca", () => {
  const s = base();
  assert.ok(params.length >= 30, "parameter " + params.length);
  assert.ok(params.some((p) => p.key === "SOLAR_PUBLIK" && p.base === 25000));
  assert.ok(params.some((p) => p.key === "SOLAR_ONGKIR" && p.source === "02 PARAMETER"));
  assert.ok(!params.some((p) => p.key === "SOLAR"), "SOLAR adalah rumus, tidak boleh bisa diedit");
  assert.equal(s.jobs.length, 15);
  assert.ok(s.resources.filter((r) => r.state === "LIVE").length >= 10);
  const bp = s.jobs.find((j) => j.kode === "BP-04")!;
  assert.ok(bp.hpp! > 0 && bp.minimum! >= bp.hpp!, "minimum di atas HPP");
  assert.ok(bp.acuan! >= bp.minimum!, "acuan tidak di bawah minimum");
});

test("rincian komponen sama dengan HPP untuk semua pekerjaan", () => {
  const s = base();
  for (const j of s.jobs) {
    const sum = readDetail(wb, j.kode).reduce((a, x) => a + (x.biaya ?? 0), 0);
    assert.ok(Math.abs(sum - (j.hpp ?? 0)) < 1, `${j.kode}: ${sum} vs ${j.hpp}`);
  }
});

test("ubah solar → HPP pekerjaan berbahan solar naik, vendor tidak berubah", () => {
  const b = base();
  applyOverrides(wb, params, { params: { SOLAR_PUBLIK: 30000 }, resources: {} }, null);
  const a = snapshot(wb, params);
  const imp = diffSnapshots(b, a);
  assert.ok(imp.hppChanged >= 4);
  const get = (s: typeof a, k: string) => s.jobs.find((j) => j.kode === k)!;
  assert.ok(get(a, "BP-04").hpp! > get(b, "BP-04").hpp!);
  assert.equal(get(a, "VM-01").hpp, get(b, "VM-01").hpp);
  assert.ok(imp.categories.length >= 4);
});

test("kunci manual & ref Accurate: harga LIVE ditolak bila selisih melebihi LIVE_CEK", () => {
  const b = base();
  const elek = b.resources.find((r) => r.code === "EL-4")!;
  assert.equal(elek.state, "LIVE");
  // harga Accurate 40.000 vs manual 30.500 (+31%) → dikarantina, pakai manual
  applyOverrides(wb, params, EMPTY_OVERRIDES, { "3300": { price: 40000, date: 46360, vendor: "CV. Uji", source: "Accurate API" } });
  const a = snapshot(wb, params).resources.find((r) => r.code === "EL-4")!;
  assert.equal(a.used, 30500);
  assert.equal(a.state, "KARANTINA");
  // harga Accurate 31.000 (+1.6%) → diterima
  applyOverrides(wb, params, EMPTY_OVERRIDES, { "3300": { price: 31000, date: 46360, vendor: "CV. Uji", source: "Accurate API" } });
  const ok = snapshot(wb, params).resources.find((r) => r.code === "EL-4")!;
  assert.equal(ok.used, 31000);
  assert.equal(ok.state, "LIVE");
  assert.ok(ok.liveVendor.includes("Accurate API"));
  // kunci manual menang atas LIVE
  applyOverrides(wb, params, { params: {}, resources: { "EL-4": { locked: true } } }, { "3300": { price: 31000, date: 46360, vendor: "CV. Uji", source: "Accurate API" } });
  const lock = snapshot(wb, params).resources.find((r) => r.code === "EL-4")!;
  assert.equal(lock.used, 30500);
  assert.equal(lock.state, "MANUAL");
});

test("ubah margin rendah mengubah harga minimum tetapi tidak HPP", () => {
  const b = base();
  applyOverrides(wb, params, { params: { MARGIN_C1: 0.2 }, resources: {} }, null);
  const a = snapshot(wb, params);
  const imp = diffSnapshots(b, a);
  assert.equal(imp.hppChanged, 0);
  assert.ok(imp.minChanged >= 8);
});

test("override dibersihkan: kembali ke nilai awal persis", () => {
  const b = base();
  applyOverrides(wb, params, { params: { OH: 0.2 }, resources: {} }, null);
  applyOverrides(wb, params, EMPTY_OVERRIDES, null);
  const a = snapshot(wb, params);
  assert.deepEqual(a.jobs.map((j) => j.hpp), b.jobs.map((j) => j.hpp));
});

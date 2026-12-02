import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_INPUT, estimate, priceIndex } from "./estimasi.ts";
import { band, computeScore, levelOf } from "./scoring.ts";
import { demoJobs, demoPublished, demoWorkload } from "../demo/data.ts";

const model = demoWorkload();
const prices = priceIndex(demoPublished(demoJobs()));
const c = model.coef.TUG;

test("luasan mengikuti Formula Lloyd's terkalibrasi (W3)", () => {
  const r = estimate(DEFAULT_INPUT, model, prices);
  const { L, B, D } = DEFAULT_INPUT;
  assert.ok(Math.abs(r.luas.bottom.rb - c.k * L * (B + 2 * c.tau * D)) < 1e-9);
  assert.ok(Math.abs(r.luas.topside.rb - c.s * D * (L + 0.5 * B)) < 1e-9);
  assert.ok(Math.abs(r.luas.bottom.geo - r.luas.bottom.rb / c.rasioBot) < 1e-9);
  assert.equal(r.luas.bulwark.pakai, 2 * (L + B) * c.bwh); // TB: keliling 2(L+B)
  assert.equal(r.luas.cuci, r.luas.bottom.pakai + r.luas.topside.pakai + r.luas.bulwark.pakai);
});

test("volume turunan: zinc, hari dock, air, listrik", () => {
  const r = estimate(DEFAULT_INPUT, model, prices);
  assert.equal(r.volume.zinc, Math.round(c.zincA + c.zincB * r.luas.bottom.rb));
  assert.equal(r.volume.hariDock, Math.round(c.hariDasar));
  assert.equal(r.volume.air, Math.round(c.airPerHari * r.volume.hariDock));
  assert.equal(r.volume.listrik, r.volume.hariDock + r.volume.hariSandar);
});

test("total = jumlah baris; minimum ≤ acuan; skenario replating menaikkan total", () => {
  const r = estimate(DEFAULT_INPUT, model, prices);
  const sum = r.lines.reduce((s, l) => s + l.jumlahAcuan, 0);
  assert.ok(Math.abs(sum - r.total.acuan) < 1e-6);
  assert.ok(r.total.minimum <= r.total.acuan);
  assert.ok(r.skenario[4].total > r.skenario[1].total);
  assert.equal(r.lines.filter((l) => l.missing).length, 0, "semua kode harga ditemukan");
});

test("tongkang memakai kode docking per panjang (ft) & tanpa bulwark", () => {
  const r = estimate({ ...DEFAULT_INPUT, jenis: "Tongkang / Barge (BG)", L: 91.5, B: 24.4, D: 5.5 }, model, prices);
  assert.equal(r.grup, "BARGE");
  assert.ok(r.lines.some((l) => l.kode === "DK-300-N")); // 91,5 m = 300 ft
  assert.equal(r.luas.bulwark.pakai, 0);
});

test("override survey menimpa model", () => {
  const r = estimate({ ...DEFAULT_INPUT, surveyBottom: 400 }, model, prices);
  assert.equal(r.luas.bottom.pakai, 400);
});

test("skor client: ambang, bobot & level", () => {
  assert.equal(band(0, [0, 7, 14, 21], false), 5);
  assert.equal(band(30, [0, 7, 14, 21], false), 1);
  assert.equal(band(null, [0, 7, 14, 21], false), 3);
  const s = computeScore({ tipe: "REPEATED", avgNilai: 3e9, fleet: 25, top: "", legal: 5, background: 5, dokTek: 5, decision: 1, kontribusi: 20, margin: 35, telat: 0, revisi: 0, tagih: 1, cancel: 0, schedule: -5, qc: 0, intervensi: 0, pic: "SB", claim: 0, lama: 5, referral: true });
  assert.equal(s.final, 5);
  assert.equal(levelOf(s.final).level, "STRATEGIC");
  assert.equal(levelOf(3).level, "PREFERRED");
  assert.equal(levelOf(1.9).level, "HIGH RISK");
});

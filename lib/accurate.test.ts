import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { accurateConfig, accurateTimestamp, diagnose, fetchLatestPrices, parseAccurateDate, parseInvoice, pick, signature } from "./accurate.ts";

const cfg = accurateConfig({ ACCURATE_API_TOKEN: "tok", ACCURATE_SIGNATURE_SECRET: "rahasia", ACCURATE_LOOKBACK_DAYS: "90" })!;

test("konfigurasi: wajib token & secret; nama field bisa ditimpa", () => {
  assert.equal(accurateConfig({}), null);
  const c = accurateConfig({ ACCURATE_API_TOKEN: "a", ACCURATE_SIGNATURE_SECRET: "b", ACCURATE_FIELD_HARGA: "price|unitPrice", ACCURATE_SIG_MODE: "hex" })!;
  assert.equal(c.fields.harga, "price|unitPrice");
  assert.equal(c.sigMode, "hex");
});

test("tanda tangan HMAC-SHA256 atas timestamp dd/MM/yyyy HH:mm:ss (WIB)", () => {
  const ts = accurateTimestamp(new Date("2026-12-07T03:04:05Z"));
  assert.equal(ts, "07/12/2026 10:04:05");
  assert.equal(signature("k", ts, "base64"), crypto.createHmac("sha256", "k").update(ts).digest("base64"));
  assert.equal(signature("k", ts, "hex"), crypto.createHmac("sha256", "k").update(ts).digest("hex"));
});

test("pick: alternatif nama field & bersarang; tanggal Accurate → serial Sheets", () => {
  assert.equal(pick({ item: { no: "A1" } }, "item.no|itemNo"), "A1");
  assert.equal(pick({ itemNo: "B2" }, "item.no|itemNo"), "B2");
  assert.equal(pick({}, "x|y"), undefined);
  assert.equal(parseAccurateDate("07/12/2026"), 46363);
});

test("parseInvoice: diskon baris & harga termasuk PPN dinetralkan", () => {
  const lines = parseInvoice({ number: "INV-9", transDate: "07/12/2026", inclusiveTax: true, vendor: { name: "CV. Uji" }, detailItem: [{ item: { no: "3300", name: "Kawat las" }, quantity: 5, unitPrice: 31000, itemDiscPercent: 10, itemUnit: { name: "Kg" } }, { item: { no: "x" }, unitPrice: 0 }] }, cfg);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].harga, Math.round(((31000 * 0.9) / 1.11) * 100) / 100);
  assert.equal(lines[0].vendor, "CV. Uji");
  assert.equal(lines[0].tanggal, 46363);
});

/** Server Accurate palsu. */
function mock(opts: { fail429Once?: boolean } = {}) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  let failed = false;
  const inv: Record<string, unknown> = {
    "3": { number: "INV-3", transDate: "05/12/2026", vendor: { name: "Vendor Baru" }, detailItem: [{ item: { no: "3300", name: "Kawat las" }, quantity: 1, unitPrice: 31000, itemUnit: { name: "Kg" } }] },
    "2": { number: "INV-2", transDate: "01/12/2026", vendor: { name: "Vendor Tengah" }, detailItem: [{ item: { no: "3300", name: "Kawat las" }, quantity: 1, unitPrice: 29000 }, { item: { no: "728", name: "Oksigen" }, quantity: 2, unitPrice: 99000 }] },
    "1": { number: "INV-1", transDate: "01/11/2026", vendor: { name: "Vendor Lama" }, detailItem: [{ item: { no: "662", name: "LPG" }, quantity: 1, unitPrice: 1400000 }] },
  };
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, headers: (init?.headers ?? {}) as Record<string, string> });
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
    if (opts.fail429Once && !failed && u.includes("purchase-invoice/list")) {
      failed = true;
      return json({}, 429);
    }
    if (u.includes("api-token.do")) return json({ s: true, d: { database: { host: "https://mock.accurate.id", alias: "MNB" } } });
    if (u.includes("item/list.do")) return json({ s: true, d: [{ id: 1 }], sp: { rowCount: 4489 } });
    if (u.includes("purchase-invoice/list.do")) return json({ s: true, d: [{ id: 1, number: "INV-1", transDate: "01/11/2026" }, { id: 3, number: "INV-3", transDate: "05/12/2026" }, { id: 2, number: "INV-2", transDate: "01/12/2026" }], sp: { pageCount: 1, rowCount: 3 } });
    const m = /detail\.do\?id=(\d+)/.exec(u);
    if (m) return json({ s: true, d: inv[m[1]] });
    return json({ s: false, d: ["tidak dikenal"] }, 404);
  }) as unknown as typeof fetch;
  return { f, calls };
}

test("fetchLatestPrices: harga terbaru menang, berhenti begitu semua ref ketemu", async () => {
  const { f, calls } = mock();
  const r = await fetchLatestPrices(["3300", "728"], cfg, { fetch: f, now: new Date("2026-12-07T00:00:00Z"), sleep: async () => {}, concurrency: 1 });
  assert.equal(r.prices["3300"].price, 31000); // INV-3 (terbaru), bukan 29.000
  assert.equal(r.prices["3300"].vendor, "Vendor Baru");
  assert.ok(r.prices["3300"].source.includes("INV-3"));
  assert.equal(r.prices["728"].price, 99000);
  assert.deepEqual(r.missing, []);
  assert.equal(r.invoicesScanned, 2, "INV-1 tidak perlu dibuka");
  // semua panggilan membawa 3 header otentikasi
  const authCalls = calls.filter((c) => !c.url.includes("api-token.do") || true);
  for (const c of authCalls) {
    assert.ok(c.headers.Authorization?.startsWith("Bearer "));
    assert.ok(c.headers["X-Api-Signature"] && c.headers["X-Api-Timestamp"]);
    assert.equal(c.headers["X-Api-Signature"], crypto.createHmac("sha256", "rahasia").update(c.headers["X-Api-Timestamp"]).digest("base64"));
  }
});

test("fetchLatestPrices: ref yang tidak ada dilaporkan; kecocokan lewat nama; retry saat 429", async () => {
  const { f } = mock({ fail429Once: true });
  const r = await fetchLatestPrices(["kawat las", "TIDAK-ADA"], cfg, { fetch: f, now: new Date("2026-12-07T00:00:00Z"), sleep: async () => {}, concurrency: 2 });
  assert.equal(r.prices["kawat las"].price, 31000);
  assert.deepEqual(r.missing, ["TIDAK-ADA"]);
  assert.equal(r.invoicesScanned, 3);
});

test("diagnose: host, jumlah barang & contoh field faktur", async () => {
  const { f } = mock();
  const d = await diagnose(cfg, { fetch: f, sleep: async () => {} });
  assert.equal(d.host, "https://mock.accurate.id");
  assert.equal(d.itemCount, 4489);
  assert.ok(d.invoiceSample && d.invoiceSample.keys.includes("unitPrice"));
});

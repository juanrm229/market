/* Klien API Accurate Online (hanya-baca): harga beli terakhir per barang dari faktur pembelian.
   Aturan harga mengikuti script di sheet Accurate Live: harga satuan faktur dikurangi diskon
   baris, dibagi (1 + PPN) bila faktur bertanda inclusiveTax. Nama field dapat diatur lewat env
   (alternatif dipisah "|") bila payload Accurate berbeda. */
import crypto from "node:crypto";
import type { AccurateMap } from "./hpp/model.ts";

export interface AccurateConfig {
  token: string;
  secret: string;
  host: string | null;
  sigMode: "base64" | "hex";
  lookbackDays: number;
  maxInvoices: number;
  ppn: number;
  fields: Record<"kode" | "nama" | "qty" | "satuan" | "harga" | "diskon" | "incl" | "vendor" | "detail" | "nomor" | "tanggal", string>;
}

const DEFAULT_FIELDS: AccurateConfig["fields"] = {
  kode: "item.no|itemNo",
  nama: "item.name|detailName",
  qty: "quantity",
  satuan: "itemUnit.name|unitName",
  harga: "unitPrice",
  diskon: "itemDiscPercent",
  incl: "inclusiveTax",
  vendor: "vendor.name|vendorName",
  detail: "detailItem",
  nomor: "number",
  tanggal: "transDate",
};

export function accurateConfig(env: Record<string, string | undefined> = process.env): AccurateConfig | null {
  const token = env.ACCURATE_API_TOKEN?.trim();
  const secret = env.ACCURATE_SIGNATURE_SECRET?.trim();
  if (!token || !secret) return null;
  const fields = { ...DEFAULT_FIELDS };
  (Object.keys(fields) as (keyof typeof fields)[]).forEach((k) => {
    const v = env[`ACCURATE_FIELD_${k.toUpperCase()}`]?.trim();
    if (v) fields[k] = v;
  });
  return {
    token,
    secret,
    host: env.ACCURATE_HOST?.trim().replace(/\/$/, "") || null,
    sigMode: env.ACCURATE_SIG_MODE === "hex" ? "hex" : "base64",
    lookbackDays: Math.max(7, Number(env.ACCURATE_LOOKBACK_DAYS) || 180),
    maxInvoices: Math.max(10, Number(env.ACCURATE_MAX_INVOICES) || 400),
    ppn: Number(env.ACCURATE_PPN) || 0.11,
    fields,
  };
}

/* ───────── util ───────── */
const pad = (n: number) => String(n).padStart(2, "0");
/** "dd/MM/yyyy HH:mm:ss" waktu Jakarta (UTC+7). */
export function accurateTimestamp(now = new Date()): string {
  const j = new Date(now.getTime() + 7 * 3600_000);
  return `${pad(j.getUTCDate())}/${pad(j.getUTCMonth() + 1)}/${j.getUTCFullYear()} ${pad(j.getUTCHours())}:${pad(j.getUTCMinutes())}:${pad(j.getUTCSeconds())}`;
}
export function accurateDate(d: Date): string {
  const j = new Date(d.getTime() + 7 * 3600_000);
  return `${pad(j.getUTCDate())}/${pad(j.getUTCMonth() + 1)}/${j.getUTCFullYear()}`;
}
export function signature(secret: string, timestamp: string, mode: "base64" | "hex"): string {
  return crypto.createHmac("sha256", secret).update(timestamp).digest(mode);
}
/** "dd/MM/yyyy" → serial tanggal Google Sheets. */
export function parseAccurateDate(s: unknown): number | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s ?? ""));
  if (!m) return null;
  return Math.floor(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])) / 86400_000) + 25569;
}

/** Ambil nilai bertingkat ("item.no") dengan beberapa alternatif ("item.no|itemNo"). */
export function pick(obj: unknown, paths: string): unknown {
  for (const path of paths.split("|")) {
    let cur: unknown = obj;
    for (const k of path.trim().split(".")) {
      if (cur && typeof cur === "object" && k in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[k];
      else {
        cur = undefined;
        break;
      }
    }
    if (cur !== undefined && cur !== null && cur !== "") return cur;
  }
  return undefined;
}

type Fetch = typeof fetch;
export interface Ctx {
  cfg: AccurateConfig;
  fetch: Fetch;
  host: string;
  sleep: (ms: number) => Promise<void>;
}

async function call(ctx: Pick<Ctx, "cfg" | "fetch" | "sleep">, url: string, method: "GET" | "POST" = "GET"): Promise<{ s?: boolean; d?: unknown; sp?: { pageCount?: number; rowCount?: number }; [k: string]: unknown }> {
  let last = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    const ts = accurateTimestamp();
    const res = await ctx.fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${ctx.cfg.token}`,
        "X-Api-Signature": signature(ctx.cfg.secret, ts, ctx.cfg.sigMode),
        "X-Api-Timestamp": ts,
        Accept: "application/json",
      },
    });
    if (res.status === 429 || res.status >= 500) {
      last = `HTTP ${res.status}`;
      await ctx.sleep(600 * (attempt + 1));
      continue;
    }
    const body = (await res.json().catch(() => ({}))) as { s?: boolean; d?: unknown; sp?: { pageCount?: number; rowCount?: number } };
    if (!res.ok || body.s === false) {
      const msg = Array.isArray(body.d) ? body.d.join("; ") : typeof body.d === "string" ? body.d : `HTTP ${res.status}`;
      throw new Error(`Accurate: ${msg}`);
    }
    return body;
  }
  throw new Error(`Accurate tidak merespons (${last})`);
}

export async function resolveHost(cfg: AccurateConfig, f: Fetch = fetch, sleep: Ctx["sleep"] = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<{ host: string; db: string }> {
  if (cfg.host) return { host: cfg.host, db: "(dari ACCURATE_HOST)" };
  const body = await call({ cfg, fetch: f, sleep }, "https://account.accurate.id/api/api-token.do", "POST");
  const d = body.d as { database?: { host?: string; alias?: string }; host?: string } | undefined;
  const host = d?.database?.host ?? d?.host;
  if (!host) throw new Error("Accurate: host database tidak ditemukan di respons api-token.do. Isi ACCURATE_HOST.");
  return { host: host.replace(/\/$/, ""), db: d?.database?.alias ?? "" };
}

export interface InvoiceHead {
  id: number | string;
  number: string;
  date: number | null;
  vendor: string;
}

export async function listInvoices(ctx: Ctx, since: Date, until: Date): Promise<InvoiceHead[]> {
  const out: InvoiceHead[] = [];
  const f = ctx.cfg.fields;
  for (let page = 1; page <= 50 && out.length < ctx.cfg.maxInvoices; page++) {
    const q = new URLSearchParams({
      fields: `id,${f.nomor},${f.tanggal},${f.vendor.split("|")[0]}`,
      "sp.page": String(page),
      "sp.pageSize": "100",
      "sp.sort": `${f.tanggal} desc`,
      "filter.transDate.op": "BETWEEN",
      "filter.transDate.val[0]": accurateDate(since),
      "filter.transDate.val[1]": accurateDate(until),
    });
    const body = await call(ctx, `${ctx.host}/accurate/api/purchase-invoice/list.do?${q}`);
    const rows = (body.d as unknown[]) ?? [];
    for (const r of rows) {
      out.push({
        id: pick(r, "id") as number,
        number: String(pick(r, f.nomor) ?? ""),
        date: parseAccurateDate(pick(r, f.tanggal)),
        vendor: String(pick(r, f.vendor) ?? ""),
      });
    }
    if (page >= (body.sp?.pageCount ?? 1) || rows.length === 0) break;
  }
  return out.sort((a, b) => (b.date ?? 0) - (a.date ?? 0)).slice(0, ctx.cfg.maxInvoices);
}

export interface InvoiceLine {
  kode: string;
  nama: string;
  satuan: string;
  qty: number;
  harga: number; // net per satuan, non-PPN
  nomor: string;
  tanggal: number | null;
  vendor: string;
}

export function parseInvoice(detail: unknown, cfg: AccurateConfig, head?: InvoiceHead): InvoiceLine[] {
  const f = cfg.fields;
  const lines = pick(detail, f.detail);
  if (!Array.isArray(lines)) return [];
  const incl = pick(detail, f.incl) === true || pick(detail, f.incl) === "true";
  const nomor = String(pick(detail, f.nomor) ?? head?.number ?? "");
  const tanggal = parseAccurateDate(pick(detail, f.tanggal)) ?? head?.date ?? null;
  const vendor = String(pick(detail, f.vendor) ?? head?.vendor ?? "");
  const out: InvoiceLine[] = [];
  for (const l of lines) {
    const unit = Number(pick(l, f.harga));
    if (!Number.isFinite(unit) || unit <= 0) continue;
    const disc = Number(pick(l, f.diskon) ?? 0) || 0;
    let net = unit * (1 - disc / 100);
    if (incl) net /= 1 + cfg.ppn;
    out.push({
      kode: String(pick(l, f.kode) ?? "").trim(),
      nama: String(pick(l, f.nama) ?? "").trim(),
      satuan: String(pick(l, f.satuan) ?? "").trim(),
      qty: Number(pick(l, f.qty) ?? 0) || 0,
      harga: Math.round(net * 100) / 100,
      nomor,
      tanggal,
      vendor,
    });
  }
  return out;
}

export interface SyncResult {
  prices: AccurateMap;
  found: string[];
  missing: string[];
  invoicesScanned: number;
  invoicesTotal: number;
  host: string;
}

/** Cari harga beli terakhir untuk daftar referensi (kode atau nama barang di Accurate). */
export async function fetchLatestPrices(refs: string[], cfg: AccurateConfig, opts: { fetch?: Fetch; now?: Date; sleep?: Ctx["sleep"]; concurrency?: number } = {}): Promise<SyncResult> {
  const f = opts.fetch ?? fetch;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const { host } = await resolveHost(cfg, f, sleep);
  const ctx: Ctx = { cfg, fetch: f, host, sleep };
  const now = opts.now ?? new Date();
  const since = new Date(now.getTime() - cfg.lookbackDays * 86400_000);
  const heads = await listInvoices(ctx, since, now);
  const want = new Map<string, string>(); // lowercase → ref asli
  refs.filter(Boolean).forEach((r) => want.set(r.trim().toLowerCase(), r.trim()));
  const prices: AccurateMap = {};
  let scanned = 0;
  const conc = opts.concurrency ?? 4;
  for (let i = 0; i < heads.length && Object.keys(prices).length < want.size; i += conc) {
    const batch = heads.slice(i, i + conc);
    const details = await Promise.all(batch.map((h) => call(ctx, `${host}/accurate/api/purchase-invoice/detail.do?id=${encodeURIComponent(String(h.id))}`).then((b) => parseInvoice(b.d, cfg, h))));
    scanned += batch.length;
    // batch sudah urut dari terbaru → baris pertama yang cocok = harga terakhir
    const flat = details.flatMap((d, k) => d.map((l) => ({ l, order: i + k }))).sort((a, b) => a.order - b.order);
    for (const { l } of flat) {
      for (const key of [l.kode.toLowerCase(), l.nama.toLowerCase()]) {
        if (key && want.has(key) && !prices[key]) {
          prices[key] = { price: l.harga, date: l.tanggal, vendor: l.vendor, source: `Accurate API · ${l.nomor}`, name: l.nama, unit: l.satuan };
        }
      }
    }
  }
  const found = [...want.keys()].filter((k) => prices[k]).map((k) => want.get(k)!);
  const missing = [...want.keys()].filter((k) => !prices[k]).map((k) => want.get(k)!);
  return { prices, found, missing, invoicesScanned: scanned, invoicesTotal: heads.length, host };
}

export interface Diagnosis {
  ok: boolean;
  host: string;
  db: string;
  itemCount: number | null;
  invoiceSample: { number: string; lines: number; keys: string[] } | null;
}

export async function diagnose(cfg: AccurateConfig, opts: { fetch?: Fetch; sleep?: Ctx["sleep"] } = {}): Promise<Diagnosis> {
  const f = opts.fetch ?? fetch;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const { host, db } = await resolveHost(cfg, f, sleep);
  const ctx: Ctx = { cfg, fetch: f, host, sleep };
  const items = await call(ctx, `${host}/accurate/api/item/list.do?fields=id&sp.pageSize=1`);
  const heads = await listInvoices({ ...ctx, cfg: { ...cfg, maxInvoices: 1 } }, new Date(Date.now() - 60 * 86400_000), new Date());
  let sample: Diagnosis["invoiceSample"] = null;
  if (heads[0]) {
    const d = await call(ctx, `${host}/accurate/api/purchase-invoice/detail.do?id=${encodeURIComponent(String(heads[0].id))}`);
    const lines = pick(d.d, cfg.fields.detail);
    const first = Array.isArray(lines) ? (lines[0] as Record<string, unknown> | undefined) : undefined;
    sample = { number: heads[0].number, lines: Array.isArray(lines) ? lines.length : 0, keys: first ? Object.keys(first).slice(0, 30) : [] };
  }
  return { ok: true, host, db, itemCount: items.sp?.rowCount ?? null, invoiceSample: sample };
}

import { getMaterialData, getScoringData, getStaffData, getStaffMaterial } from "@/lib/data";
import { getViewer } from "@/lib/session";

export interface SearchIndex {
  materials: { key: string; k: string; n: string; h: number }[];
  jobs: { k: string; n: string; s: string; a: number }[];
  clients: { s: string; n: string; l: string; f: number }[];
  ships: { k: string; n: string; c: string; s: string; d: string }[];
}

/** Indeks pencarian ⌘K — isinya disaring sesuai level akses pengguna. */
export async function GET() {
  const v = await getViewer();
  if (!v) return Response.json({ error: "unauthorized" }, { status: 401 });
  const has = (p: string) => v.perms.includes(p as never);
  const body: SearchIndex = { materials: [], jobs: [], clients: [], ships: [] };
  if (has("harga.jual")) {
    const s = await getStaffData();
    body.jobs = s.published.map((x) => ({ k: x.kode, n: x.pekerjaan, s: x.spesifikasi || x.kategori, a: x.acuan }));
  }
  if (has("material.beli")) {
    const m = await getMaterialData();
    body.materials = m.materials.map((x) => ({ key: x.key, k: x.kode, n: x.nama, h: x.harga }));
  } else if (has("material.jual")) {
    const m = await getStaffMaterial();
    body.materials = m.materials.map((x) => ({ key: x.key, k: x.kode, n: x.nama, h: x.harga }));
  }
  if (has("klien.lihat") || has("pipeline.lihat")) {
    const sc = await getScoringData();
    if (has("klien.lihat")) body.clients = sc.clients.map((c) => ({ s: c.slug, n: c.client, l: c.level, f: c.final }));
    if (has("pipeline.lihat")) body.ships = sc.pipeline.map((p) => ({ k: p.kodeKapal, n: p.kapal, c: p.client, s: p.slug, d: p.prediksi }));
  }
  return Response.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

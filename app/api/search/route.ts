import { getViewer } from "@/lib/session";
import { getCtx, getPublishedState, paramViews } from "@/lib/hpp/service";

export interface SearchIndex {
  jobs: { k: string; n: string; s: string; a: number }[];
  consumables: { c: string; n: string; u: string; p: number | null }[];
  params: { k: string; n: string; g: string }[];
}

/** Indeks pencarian ⌘K — isinya disaring sesuai level akses. */
export async function GET() {
  const v = await getViewer();
  if (!v) return Response.json({ error: "unauthorized" }, { status: 401 });
  const has = (p: string) => v.perms.includes(p as never);
  const out: SearchIndex = { jobs: [], consumables: [], params: [] };
  const c = await getCtx();
  if (has("hpp.lihat")) {
    out.jobs = c.snap.jobs.map((j) => ({ k: j.kode, n: j.pekerjaan, s: j.spesifikasi || j.kategori, a: j.acuan ?? 0 }));
  } else if (has("harga.jual")) {
    const pub = await getPublishedState(c);
    out.jobs = pub.rows.map((r) => ({ k: r.kode, n: r.pekerjaan, s: r.spesifikasi || r.kategori, a: r.acuan }));
  }
  if (has("consumable.lihat")) out.consumables = c.snap.resources.filter((r) => !r.derived).map((r) => ({ c: r.code, n: r.name, u: r.unitBase, p: r.perBase }));
  if (has("parameter.lihat")) out.params = paramViews(c).map((p) => ({ k: p.key, n: p.label, g: p.group }));
  return Response.json(out, { headers: { "Cache-Control": "private, no-store" } });
}

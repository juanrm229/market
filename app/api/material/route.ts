import { getMaterialData } from "@/lib/data";
import { getViewer } from "@/lib/session";

/** Riwayat faktur & stok satu material — hanya untuk level dengan izin material.beli. */
export async function GET(req: Request) {
  const v = await getViewer();
  if (!v?.perms.includes("material.beli")) return Response.json({ error: "forbidden" }, { status: 403 });
  const u = new URL(req.url);
  const kode = u.searchParams.get("kode") ?? "";
  const nama = (u.searchParams.get("nama") ?? "").toLowerCase();
  const d = await getMaterialData();
  const history = d.purchases.filter((p) => (kode ? p.kode === kode : p.nama.toLowerCase() === nama)).sort((a, b) => a.tgl.localeCompare(b.tgl));
  const stock = kode ? d.stock.filter((s) => s.kode === kode) : [];
  return Response.json({ history, stock });
}

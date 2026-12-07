import { revalidateTag } from "next/cache";
import { getEngine } from "@/lib/hpp/engine";

/** Dipanggil Apps Script (onEdit Kalkulator HPP) agar situs memuat ulang rumus tanpa menunggu TTL 10 menit.
 *  POST /api/revalidate  { "token": "...", "source": "hpp" | "accurate" | "store" } */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string; source?: string };
  const expected = process.env.REVALIDATE_TOKEN;
  if (!expected || body.token !== expected) return Response.json({ ok: false, error: "token tidak valid" }, { status: 401 });
  const allowed = ["hpp", "accurate", "store", "panel"];
  const tags = body.source && allowed.includes(body.source) ? [body.source] : allowed;
  tags.forEach((t) => revalidateTag(t, "max"));
  if (tags.includes("hpp")) await getEngine(true);
  return Response.json({ ok: true, revalidated: tags, at: new Date().toISOString() });
}

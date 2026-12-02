import { revalidateTag } from "next/cache";

/** Dipanggil Apps Script (onEdit / setelah sinkron Accurate) agar website langsung segar.
 *  POST /api/revalidate  { "token": "...", "source": "accurate" } */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string; source?: string };
  const expected = process.env.REVALIDATE_TOKEN;
  if (!expected || body.token !== expected) return Response.json({ ok: false, error: "token tidak valid" }, { status: 401 });
  const allowed = ["hpp", "staff", "accurate", "scoring"];
  const tags = body.source && allowed.includes(body.source) ? [body.source] : allowed;
  tags.forEach((t) => revalidateTag(t, "max"));
  return Response.json({ ok: true, revalidated: tags, at: new Date().toISOString() });
}

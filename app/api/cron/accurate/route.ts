import { revalidateTag } from "next/cache";
import { getCtx, syncAccurate } from "@/lib/hpp/service";
import { writeLog } from "@/lib/panel";

export const maxDuration = 120;

/** Tarikan harga consumable dari Accurate secara terjadwal (Vercel Cron).
 *  Vercel mengirim `Authorization: Bearer $CRON_SECRET`; tanpa CRON_SECRET endpoint ini menolak semua permintaan. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ ok: false, error: "tidak diizinkan" }, { status: 401 });
  try {
    const c = await getCtx();
    const r = await syncAccurate(c);
    await writeLog({ email: "cron", level: "SISTEM", aksi: "TARIK ACCURATE", detail: `terjadwal · ${r.message}`, sumber: "cron" });
    if (r.ok) revalidateTag("store", "max");
    return Response.json({ ok: r.ok, message: r.message, found: r.found, missing: r.missing.length }, { status: r.ok ? 200 : 502 });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

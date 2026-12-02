import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { OAuth2Client } from "google-auth-library";
import { SESSION_COOKIE, SESSION_TTL, signSession, superadminEmails } from "@/lib/auth";
import { getPanelData, touchLogin, writeLog } from "@/lib/panel";
import { appOrigin } from "../google/route";

const fail = (req: NextRequest, code: string) => NextResponse.redirect(new URL(`/login?error=${code}`, req.url));

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  let saved: { state?: string; next?: string } = {};
  try {
    saved = JSON.parse(req.cookies.get("mnb_oauth")?.value ?? "{}");
  } catch {}
  if (!code || !state || state !== saved.state) return fail(req, "state");

  const client = new OAuth2Client(process.env.AUTH_GOOGLE_ID, process.env.AUTH_GOOGLE_SECRET, `${appOrigin(req)}/api/auth/callback`);
  let email = "";
  let name = "";
  try {
    const { tokens } = await client.getToken(code);
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token!, audience: process.env.AUTH_GOOGLE_ID });
    const p = ticket.getPayload();
    if (!p?.email || !p.email_verified) return fail(req, "email");
    email = p.email.toLowerCase();
    name = p.name ?? email;
  } catch (e) {
    console.error("[auth]", e);
    return fail(req, "google");
  }

  const panel = await getPanelData();
  const isSuper = superadminEmails().includes(email);
  const user = panel.users.find((u) => u.email === email);
  if (!isSuper && (!user || !user.aktif)) {
    await writeLog({ email, level: "", aksi: "LOGIN DITOLAK", detail: user ? "Akun nonaktif" : "Email belum terdaftar di PENGGUNA" });
    return fail(req, user ? "nonaktif" : "belum-terdaftar");
  }
  const role = isSuper ? "SUPERADMIN" : user!.level;
  const token = await signSession({ email, name: user?.nama || name, role });
  await touchLogin(email);
  await writeLog({ email, level: role, aksi: "LOGIN", detail: "Masuk dengan akun Google" });
  revalidateTag("panel", "max");

  const res = NextResponse.redirect(new URL(saved.next ?? "/", req.url));
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_TTL });
  res.cookies.delete("mnb_oauth");
  return res;
}

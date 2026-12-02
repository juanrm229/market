import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SESSION_TTL, demoLoginAllowed, signSession } from "@/lib/auth";
import { isRole, ROLE_META } from "@/lib/rbac";
import { writeLog } from "@/lib/panel";

/** Login demo: pilih level untuk mencoba tampilan. Mati otomatis bila data live / Google login aktif. */
export async function POST(req: NextRequest) {
  if (!demoLoginAllowed()) return NextResponse.redirect(new URL("/login?error=demo-off", req.url), 303);
  const form = await req.formData();
  const role = String(form.get("role") ?? "");
  if (!isRole(role)) return NextResponse.redirect(new URL("/login", req.url), 303);
  const email = `${role.toLowerCase().replace(/\s+/g, ".")}@demo.mnb`;
  const token = await signSession({ email, name: `${ROLE_META[role].label} (demo)`, role, demo: true });
  await writeLog({ email, level: role, aksi: "LOGIN", detail: "Login demo" });
  const res = NextResponse.redirect(new URL("/", req.url), 303);
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_TTL, secure: process.env.NODE_ENV === "production" });
  return res;
}

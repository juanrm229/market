import { NextResponse, type NextRequest } from "next/server";
import { googleAuthEnabled } from "@/lib/auth";

export function appOrigin(req: NextRequest) {
  return process.env.APP_URL?.replace(/\/$/, "") ?? req.nextUrl.origin;
}

/** Mulai login Google (OAuth 2.0 authorization code + state anti-CSRF). */
export async function GET(req: NextRequest) {
  if (!googleAuthEnabled()) return NextResponse.redirect(new URL("/login?error=google-off", req.url));
  const next = req.nextUrl.searchParams.get("next") ?? "/";
  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: process.env.AUTH_GOOGLE_ID!,
    redirect_uri: `${appOrigin(req)}/api/auth/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
    access_type: "online",
  });
  const res = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  res.cookies.set("mnb_oauth", JSON.stringify({ state, next: next.startsWith("/") ? next : "/" }), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600,
  });
  return res;
}

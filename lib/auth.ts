/* Sesi tertanda HMAC-SHA256 (Web Crypto) — aman dipakai di proxy & server.
   Cookie: base64url(JSON payload) + "." + base64url(signature). */
import type { SessionUser } from "./rbac";

export const SESSION_COOKIE = "mnb_session";
export const SESSION_TTL = 60 * 60 * 12; // 12 jam

export interface SessionPayload extends SessionUser {
  exp: number; // detik epoch
}

const enc = new TextEncoder();

function b64url(bytes: Uint8Array | ArrayBuffer): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  b.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): Uint8Array {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && googleAuthEnabled()) {
    throw new Error("AUTH_SECRET wajib diisi (min. 16 karakter) saat login Google aktif");
  }
  return "mnb-dev-secret-only-for-demo-mode";
}

async function key() {
  return crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signSession(user: SessionUser): Promise<string> {
  const payload: SessionPayload = { ...user, exp: Math.floor(Date.now() / 1000) + SESSION_TTL };
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await key(), enc.encode(body));
  return `${body}.${b64url(sig)}`;
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(), fromB64url(sig) as BufferSource, enc.encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(fromB64url(body))) as SessionPayload;
    if (!p.exp || p.exp < Date.now() / 1000) return null;
    return p;
  } catch {
    return null;
  }
}

export function googleAuthEnabled() {
  return !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

/** Login demo (pilih level) hanya boleh bila Google login belum dipasang DAN
 *  tidak ada spreadsheet live — supaya data asli tidak pernah terbuka tanpa login. */
export function demoLoginAllowed() {
  if (googleAuthEnabled()) return false;
  if (process.env.ALLOW_DEMO_LOGIN === "true") return true;
  const anyLive = ["SHEET_HPP_ID", "SHEET_STAFF_ID", "SHEET_ACCURATE_ID", "SHEET_SCORING_ID"].some((k) => !!process.env[k]);
  const hasCreds = !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  return !(anyLive && hasCreds);
}

export function superadminEmails(): string[] {
  return (process.env.SUPERADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

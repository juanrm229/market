import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, superadminEmails, verifySession } from "./auth";
import { getPanelData } from "./panel";
import { isLive } from "./google";
import { PERMS, can, type Perm, type Role, type Viewer } from "./rbac";

/** Pengguna yang sedang login + izinnya. Status aktif & level selalu dicek ulang
 *  ke sheet PENGGUNA (cache 20 dtk), jadi menonaktifkan pengguna berlaku cepat. */
export async function getViewer(): Promise<Viewer | null> {
  const p = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!p) return null;
  const panel = await getPanelData();
  let role: Role = p.role;
  if (!p.demo) {
    const isSuper = superadminEmails().includes(p.email);
    if (isSuper) role = "SUPERADMIN";
    else if (!isLive("panel") || panel.mode !== "live") return null;
    else {
      const u = panel.users.find((x) => x.email === p.email);
      if (!u || !u.aktif) return null;
      role = u.level;
    }
  }
  const perms = PERMS.filter((x) => can(panel.matrix, role, x.key)).map((x) => x.key);
  return { email: p.email, name: p.name, role, demo: p.demo, perms };
}

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}

export const has = (v: Viewer | null, perm: Perm) => !!v && v.perms.includes(perm);

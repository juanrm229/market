import { requireViewer } from "@/lib/session";
import type { Viewer } from "@/lib/rbac";

/** Membaca sesi (dinamis) lalu merender anak dengan data pengguna. */
export async function ViewerShell({ children }: { children: (v: Viewer) => React.ReactNode }) {
  const viewer = await requireViewer();
  return <>{children(viewer)}</>;
}

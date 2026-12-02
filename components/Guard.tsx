import Link from "next/link";
import { Lock } from "lucide-react";
import { requireViewer } from "@/lib/session";
import { PERMS, ROLE_META, type Perm, type Viewer } from "@/lib/rbac";

/** Penjaga halaman di server: tanpa izin → kartu akses ditolak (data tidak pernah dikirim). */
export async function Guard({ perm, children }: { perm: Perm; children: (v: Viewer) => React.ReactNode }) {
  const v = await requireViewer();
  if (!v.perms.includes(perm)) return <Denied perm={perm} viewer={v} />;
  return <>{children(v)}</>;
}

export function Denied({ perm, viewer }: { perm: Perm; viewer: Viewer }) {
  const label = PERMS.find((p) => p.key === perm)?.label ?? perm;
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="tile max-w-md p-8 text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-surface-2"><Lock className="h-5 w-5" /></div>
        <h1 className="text-[20px] font-semibold">Halaman ini tidak tersedia untuk level {ROLE_META[viewer.role].label}</h1>
        <p className="mt-2 text-[13.5px] text-ink-2">Dibutuhkan akses <b>{label}</b>. Minta Superadmin mengubah level atau matriks akses di Control Panel.</p>
        <Link href="/" className="btn btn-primary mt-6">Kembali ke beranda</Link>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mt-6 space-y-4">
      <div className="skeleton h-16 w-1/2" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="skeleton h-40" /><div className="skeleton h-40" /><div className="skeleton h-40" />
      </div>
      <div className="skeleton h-[50vh]" />
    </div>
  );
}

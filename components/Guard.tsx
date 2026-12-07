import Link from "next/link";
import { Icon } from "@/components/icons/Icon";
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
      <div className="plate max-w-md p-8 text-center">
        <Icon name="lock" size={30} className="mx-auto text-accent" />
        <h1 className="display mt-3 text-[30px] uppercase">Di luar wewenang level ini</h1>
        <p className="mt-2 text-[13.5px] text-ink-2">
          Halaman ini butuh akses <b>{label}</b>, sedangkan level Anda <b>{ROLE_META[viewer.role].label}</b>. Minta Superadmin mengubah level atau matriks akses di Control Panel.
        </p>
        <Link href="/" className="btn btn-ink mt-6">Kembali ke beranda</Link>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mt-8 space-y-4">
      <div className="skeleton h-20 w-1/2" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="skeleton h-32" /><div className="skeleton h-32" /><div className="skeleton h-32" />
      </div>
      <div className="skeleton h-[50vh]" />
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Check, Minus } from "lucide-react";
import { getPanelData } from "@/lib/panel";
import { PERMS, ROLES, ROLE_META, can } from "@/lib/rbac";
import { Guard, PageSkeleton } from "@/components/Guard";
import { StatusPill, Tile } from "@/components/ui/primitives";
import { PanelModeBanner } from "./PanelModeBanner";

export default function PanelHome() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="approval.ajukan">
        {(v) => <Overview email={v.email} perms={v.perms} />}
      </Guard>
    </Suspense>
  );
}

async function Overview({ email, perms }: { email: string; perms: string[] }) {
  const d = await getPanelData();
  const pending = d.approvals.filter((a) => a.status === "MENUNGGU");
  const mine = d.approvals.filter((a) => a.pemohon === email);
  const showUsers = perms.includes("panel.pengguna");
  return (
    <>
      <PanelModeBanner mode={d.mode} error={d.error} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {ROLES.map((r) => (
          <div key={r} className="tile p-5">
            <div className="flex items-center gap-2 text-[12px] font-medium text-ink-2"><span className="h-2 w-2 rounded-full" style={{ background: ROLE_META[r].color }} />{ROLE_META[r].label}</div>
            <div className="num mt-2 text-[34px] font-light leading-none tracking-tight">{showUsers ? d.users.filter((u) => u.level === r && u.aktif).length : PERMS.filter((p) => can(d.matrix, r, p.key)).length}</div>
            <div className="mt-2 text-[12px] text-ink-3">{showUsers ? "pengguna aktif" : "izin aktif"}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Tile className="lg:col-span-5" no="Persetujuan" title={perms.includes("approval.putuskan") ? `${pending.length} menunggu keputusan` : `Pengajuan saya (${mine.length})`} action={<Link href="/panel/persetujuan" className="arrow-btn" aria-label="Buka"><ArrowUpRight className="h-4 w-4" /></Link>}>
          <ul className="divide-y divide-line">
            {(perms.includes("approval.putuskan") ? pending : mine).slice(0, 6).map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2.5 text-[13px]">
                <div className="min-w-0 flex-1"><div className="truncate font-medium">{a.kapal}</div><div className="font-mono text-[11px] text-ink-3">{a.id} · {a.pemohon}</div></div>
                <StatusPill tone={a.status === "MENUNGGU" ? "warn" : a.status === "DISETUJUI" ? "good" : "bad"}>{a.status}</StatusPill>
              </li>
            ))}
            {!(perms.includes("approval.putuskan") ? pending : mine).length && <li className="py-8 text-center text-[13px] text-ink-3">Tidak ada pengajuan.</li>}
          </ul>
        </Tile>

        <Tile className="lg:col-span-7" no="Hak akses per level" title="Ringkasan matriks akses" action={perms.includes("panel.akses") ? <Link href="/panel/akses" className="arrow-btn" aria-label="Ubah"><ArrowUpRight className="h-4 w-4" /></Link> : undefined}>
          <div className="overflow-x-auto scroll-thin">
            <table className="dt w-full min-w-[560px]">
              <thead><tr><th>Akses</th>{ROLES.map((r) => <th key={r} className="!text-center">{ROLE_META[r].label}</th>)}</tr></thead>
              <tbody>
                {PERMS.map((p) => (
                  <tr key={p.key}>
                    <td><div className="text-[12.5px]">{p.label}</div><div className="font-mono text-[10.5px] text-ink-3">{p.key}</div></td>
                    {ROLES.map((r) => (
                      <td key={r} className="text-center">{can(d.matrix, r, p.key) ? <Check className="mx-auto h-4 w-4 text-good" aria-label="boleh" /> : <Minus className="mx-auto h-4 w-4 text-ink-3" aria-label="tidak" />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tile>
      </div>
    </>
  );
}

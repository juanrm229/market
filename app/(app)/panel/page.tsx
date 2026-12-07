import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons/Icon";
import { Guard, PageSkeleton } from "@/components/Guard";
import { Plate, Stat } from "@/components/ui/kit";
import { getPanelData } from "@/lib/panel";
import { PERMS, ROLES, ROLE_META, can } from "@/lib/rbac";
import { PanelModeBanner } from "./PanelModeBanner";

export default function PanelHome() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="panel.log">{(v) => <Overview perms={v.perms} />}</Guard>
    </Suspense>
  );
}

async function Overview({ perms }: { perms: string[] }) {
  const d = await getPanelData();
  const showUsers = perms.includes("panel.pengguna");
  return (
    <>
      <PanelModeBanner mode={d.mode} error={d.error} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ROLES.map((r) => (
          <Stat key={r} label={ROLE_META[r].label} value={showUsers ? d.users.filter((u) => u.level === r && u.aktif).length : PERMS.filter((p) => can(d.matrix, r, p.key)).length} unit={showUsers ? "pengguna aktif" : "izin"} sub={ROLE_META[r].desc} />
        ))}
      </div>
      <div className="mt-5">
        <Plate no="Hak akses" title="Ringkasan matriks akses" action={perms.includes("panel.akses") ? <Link href="/panel/akses" className="text-[12px] font-medium text-accent hover:underline">Ubah →</Link> : undefined} bodyClassName="p-0">
          <div className="scroll-thin overflow-x-auto">
            <table className="tbl min-w-[600px]">
              <thead><tr><th>Akses</th>{ROLES.map((r) => <th key={r} className="text-center">{ROLE_META[r].label}</th>)}</tr></thead>
              <tbody>
                {PERMS.map((p) => (
                  <tr key={p.key}>
                    <td><div className="text-[12.5px]">{p.label}</div><div className="mono text-[10.5px] text-ink-3">{p.key}</div></td>
                    {ROLES.map((r) => (
                      <td key={r} className="text-center">{can(d.matrix, r, p.key) ? <Icon name="check" size={16} className="mx-auto text-good" title="boleh" /> : <Icon name="minus" size={16} className="mx-auto text-ink-3" title="tidak" />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Plate>
      </div>
    </>
  );
}

"use client";
import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Lock, RotateCcw, Save } from "lucide-react";
import { DEFAULT_MATRIX, PERMS, ROLES, ROLE_META, type Matrix, type Perm, type Role } from "@/lib/rbac";
import { saveAccessMatrix } from "@/app/actions";
import { Tile } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export function AccessMatrix({ initial }: { initial: Matrix }) {
  const [m, setM] = useState<Matrix>(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = useMemo(() => JSON.stringify(m) !== JSON.stringify(initial), [m, initial]);
  const modules = [...new Set(PERMS.map((p) => p.modul))];
  const toggle = (r: Role, p: Perm) => {
    if (r === "SUPERADMIN" || p === "beranda.lihat") return;
    setM((x) => ({ ...x, [r]: x[r].includes(p) ? x[r].filter((k) => k !== p) : [...x[r], p] }));
  };
  const save = () =>
    start(async () => {
      const res = await saveAccessMatrix(m);
      if (res.ok) { toast.success(res.message); router.refresh(); } else toast.error(res.message);
    });
  return (
    <Tile
      no="Matriks akses"
      title="Centang = level boleh memakai fitur. Superadmin selalu penuh."
      action={
        <div className="flex gap-2">
          <button className="btn" onClick={() => setM(structuredClone(DEFAULT_MATRIX))}><RotateCcw className="h-4 w-4" />Default</button>
          <button className="btn btn-primary" onClick={save} disabled={!dirty || pending}><Save className="h-4 w-4" />{pending ? "Menyimpan…" : "Simpan"}</button>
        </div>
      }
    >
      <div className="overflow-x-auto scroll-thin">
        <table className="dt w-full min-w-[760px]">
          <thead>
            <tr>
              <th>Fitur</th>
              {ROLES.map((r) => (
                <th key={r} className="!text-center"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: ROLE_META[r].color }} />{ROLE_META[r].label}</span></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {modules.map((mod) => (
              <Fragment key={mod}>
                <tr><td colSpan={5} className="!bg-surface-2 !py-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-3">{mod}</td></tr>
                {PERMS.filter((p) => p.modul === mod).map((p) => (
                  <tr key={p.key}>
                    <td><div className="text-[13px]">{p.label}</div><div className="font-mono text-[10.5px] text-ink-3">{p.key}</div></td>
                    {ROLES.map((r) => {
                      const on = r === "SUPERADMIN" || m[r].includes(p.key);
                      const locked = r === "SUPERADMIN" || p.key === "beranda.lihat";
                      return (
                        <td key={r} className="text-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={on}
                            aria-label={`${p.label} untuk ${ROLE_META[r].label}`}
                            onClick={() => toggle(r, p.key)}
                            disabled={locked}
                            className={cn("relative inline-flex h-6 w-11 items-center rounded-full transition", on ? "bg-pill" : "bg-surface-3", locked && "opacity-60")}
                          >
                            <span className={cn("absolute h-5 w-5 rounded-full bg-[var(--surface)] shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
                            {locked && <Lock className="absolute -right-5 h-3 w-3 text-ink-3" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12px] text-ink-3">Perubahan tersimpan di tab AKSES pada sheet MNB Control Panel dan berlaku untuk semua pengguna dalam ±20 detik. Data yang tidak diizinkan tidak pernah dikirim ke browser.</p>
    </Tile>
  );
}

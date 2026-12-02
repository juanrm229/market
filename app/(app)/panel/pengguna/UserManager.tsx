"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Pencil, Plus, Search, X } from "lucide-react";
import type { PanelUser } from "@/lib/panel";
import { ROLES, ROLE_META, type Role } from "@/lib/rbac";
import { saveUser } from "@/app/actions";
import { StatusPill, Tile } from "@/components/ui/primitives";

type U = Omit<PanelUser, "row">;
const EMPTY: U = { email: "", nama: "", level: "STAFF", aktif: true, jabatan: "", ditambahkan: "", oleh: "", loginTerakhir: "", catatan: "" };

export function UserManager({ users, me, envSupers }: { users: U[]; me: string; envSupers: string[] }) {
  const [q, setQ] = useState("");
  const [lv, setLv] = useState<Role | "all">("all");
  const [edit, setEdit] = useState<U | null>(null);
  const rows = useMemo(
    () => users.filter((u) => (lv === "all" || u.level === lv) && `${u.email} ${u.nama} ${u.jabatan}`.toLowerCase().includes(q.toLowerCase())),
    [users, q, lv],
  );
  return (
    <Tile no="Pengguna" title={`${users.filter((u) => u.aktif).length} aktif dari ${users.length} pengguna`} action={<button className="btn btn-primary" onClick={() => setEdit({ ...EMPTY })}><Plus className="h-4 w-4" />Tambah pengguna</button>}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input className="input !rounded-full pl-10" placeholder="Cari email, nama, jabatan…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {(["all", ...ROLES] as const).map((r) => (
          <button key={r} onClick={() => setLv(r)} className={`rounded-full px-3.5 py-1.5 text-[12.5px] ${lv === r ? "bg-pill text-pill-ink" : "bg-surface-2 text-ink-2"}`}>{r === "all" ? "Semua" : ROLE_META[r].label}</button>
        ))}
      </div>
      <div className="overflow-x-auto scroll-thin">
        <table className="dt w-full min-w-[820px]">
          <thead><tr><th>Pengguna</th><th>Level</th><th>Jabatan</th><th>Status</th><th>Login terakhir</th><th>Ditambahkan</th><th /></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.email}>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white" style={{ background: ROLE_META[u.level].color }}>{(u.nama || u.email).slice(0, 2).toUpperCase()}</span>
                    <div className="min-w-0"><div className="truncate font-medium">{u.nama || "—"} {u.email === me && <span className="text-[11px] text-ink-3">(Anda)</span>}</div><div className="truncate text-[12px] text-ink-3">{u.email}</div></div>
                  </div>
                </td>
                <td><span className="chip" style={{ color: ROLE_META[u.level].color, borderColor: `color-mix(in oklab, ${ROLE_META[u.level].color} 40%, transparent)` }}>{ROLE_META[u.level].label}</span></td>
                <td className="text-ink-2">{u.jabatan || "—"}</td>
                <td><StatusPill tone={u.aktif ? "good" : "muted"}>{u.aktif ? "Aktif" : "Nonaktif"}</StatusPill></td>
                <td className="num text-ink-2">{u.loginTerakhir || "—"}</td>
                <td className="text-[12px] text-ink-3">{u.ditambahkan} · {u.oleh}</td>
                <td className="text-right"><button className="arrow-btn hover:!rotate-0" onClick={() => setEdit(u)} aria-label={`Ubah ${u.email}`}><Pencil className="h-3.5 w-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {envSupers.length > 0 && <p className="mt-3 text-[12px] text-ink-3">Superadmin dari environment (selalu bisa masuk): {envSupers.join(", ")}</p>}
      <AnimatePresence>{edit && <Editor u={edit} isNew={!users.some((x) => x.email === edit.email)} me={me} onClose={() => setEdit(null)} />}</AnimatePresence>
    </Tile>
  );
}

function Editor({ u, isNew, me, onClose }: { u: U; isNew: boolean; me: string; onClose: () => void }) {
  const [f, setF] = useState(u);
  const [pending, start] = useTransition();
  const router = useRouter();
  const self = u.email === me;
  const submit = () =>
    start(async () => {
      const r = await saveUser({ email: f.email, nama: f.nama, level: f.level, aktif: f.aktif, jabatan: f.jabatan, catatan: f.catatan });
      if (r.ok) { toast.success(r.message); onClose(); router.refresh(); } else toast.error(r.message);
    });
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/35 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, scale: 0.98 }} className="tile relative w-full max-w-lg p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-[19px] font-semibold">{isNew ? "Tambah pengguna" : "Ubah pengguna"}</h3>
          <button className="arrow-btn hover:!rotate-0" onClick={onClose} aria-label="Tutup"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <label className="col-span-2 block text-[12px] font-medium text-ink-2">Email Google
            <input className="input mt-1" type="email" value={f.email} disabled={!isNew} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="nama@gmail.com" />
          </label>
          <label className="block text-[12px] font-medium text-ink-2">Nama
            <input className="input mt-1" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} />
          </label>
          <label className="block text-[12px] font-medium text-ink-2">Jabatan
            <input className="input mt-1" value={f.jabatan} onChange={(e) => setF({ ...f, jabatan: e.target.value })} placeholder="mis. Estimator" />
          </label>
        </div>
        <div className="mt-4 text-[12px] font-medium text-ink-2">Level</div>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {ROLES.map((r) => (
            <button key={r} type="button" disabled={self && r !== "SUPERADMIN"} onClick={() => setF({ ...f, level: r })}
              className={`rounded-2xl border p-3 text-left transition disabled:opacity-40 ${f.level === r ? "border-transparent bg-pill text-pill-ink" : "border-line-2 hover:bg-surface-2"}`}>
              <div className="text-[13px] font-semibold">{ROLE_META[r].label}</div>
              <div className={`mt-0.5 text-[11px] leading-snug ${f.level === r ? "opacity-70" : "text-ink-3"}`}>{ROLE_META[r].desc}</div>
            </button>
          ))}
        </div>
        <label className="mt-4 flex items-center justify-between rounded-2xl bg-surface-2 px-4 py-3 text-[13px]">
          <span><b>Aktif</b><span className="block text-[11.5px] text-ink-3">Nonaktif = tidak bisa login, riwayat tetap tersimpan</span></span>
          <input type="checkbox" className="h-5 w-5 accent-[var(--pill)]" checked={f.aktif} disabled={self} onChange={(e) => setF({ ...f, aktif: e.target.checked })} />
        </label>
        <label className="mt-3 block text-[12px] font-medium text-ink-2">Catatan
          <input className="input mt-1" value={f.catatan} onChange={(e) => setF({ ...f, catatan: e.target.value })} />
        </label>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" onClick={submit} disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

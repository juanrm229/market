"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "motion/react";
import { Anchor, Calculator, FilePlus2, Package, Receipt, RefreshCw, Ship, Users } from "lucide-react";
import { NAV, type Perm } from "@/lib/rbac";
import { NavIcon } from "./Icon";
import type { SearchIndex } from "@/app/api/search/route";
import { fmt } from "@/lib/format";

export function CommandPalette({ perms }: { perms: Perm[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState<SearchIndex | null>(null);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea,select")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mnb:cmdk", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mnb:cmdk", onOpen);
    };
  }, []);

  useEffect(() => {
    if (open && !idx) fetch("/api/search").then((r) => r.json()).then(setIdx).catch(() => {});
    if (!open) setQ("");
  }, [open, idx]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  const ql = q.trim().toLowerCase();
  const match = (s: string) => !ql || s.toLowerCase().includes(ql);
  const LIMIT = ql ? 8 : 4;

  const mats = idx?.materials.filter((m) => match(m.n + " " + m.k)).slice(0, LIMIT) ?? [];
  const jobs = idx?.jobs.filter((j) => match(j.n + " " + j.k + " " + j.s)).slice(0, LIMIT) ?? [];
  const clients = idx?.clients.filter((c) => match(c.n)).slice(0, LIMIT) ?? [];
  const ships = idx?.ships.filter((s) => match(s.n + " " + s.c)).slice(0, LIMIT) ?? [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <motion.div
            initial={{ y: 12, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
            className="tile relative w-full max-w-2xl overflow-hidden"
          >
            <Command shouldFilter={false} label="Pencarian global" className="[&_[cmdk-group-heading]]:block-no [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3">
              <Command.Input
                autoFocus
                value={q}
                onValueChange={setQ}
                placeholder="Ketik material, kode pekerjaan, client, kapal…"
                className="w-full border-b border-line bg-transparent px-5 py-4 text-[15px] outline-none placeholder:text-ink-3"
              />
              <Command.List className="scroll-thin max-h-[60vh] overflow-y-auto p-2">
                <Command.Empty className="px-4 py-8 text-center text-sm text-ink-3">{idx ? "Tidak ada hasil." : "Memuat indeks…"}</Command.Empty>
                {!ql && (
                  <Command.Group heading="AKSI CEPAT">
                    <Item onSelect={() => go("/estimasi")} icon={<Calculator className="h-4 w-4" />} title="Buat estimasi docking baru" sub="Ukuran kapal → volume → harga terbit" />
                    {perms.includes("project.input") && <Item onSelect={() => go("/klien/baru")} icon={<FilePlus2 className="h-4 w-4" />} title="Input project baru" sub="Masuk ke DATA PROJECT (Client Scoring)" />}
                    {perms.includes("panel.integrasi") && <Item onSelect={() => go("/panel/integrasi")} icon={<RefreshCw className="h-4 w-4" />} title="Sinkron ulang semua sheet" sub="Control panel · integrasi" />}
                  </Command.Group>
                )}
                <Command.Group heading="HALAMAN">
                  {NAV.filter((n) => perms.includes(n.perm) && match(n.label + " " + n.hint)).map((n) => (
                    <Item key={n.href} onSelect={() => go(n.href)} icon={<NavIcon name={n.icon} className="h-4 w-4" />} title={n.label} sub={n.hint} />
                  ))}
                </Command.Group>
                {jobs.length > 0 && (
                  <Command.Group heading="HARGA JASA">
                    {jobs.map((j) => (
                      <Item key={j.k} onSelect={() => go(`/harga-jasa?q=${encodeURIComponent(j.k)}`)} icon={<Receipt className="h-4 w-4" />} title={`${j.k} · ${j.n}`} sub={j.s} right={fmt.rp(j.a)} />
                    ))}
                  </Command.Group>
                )}
                {mats.length > 0 && (
                  <Command.Group heading="MATERIAL">
                    {mats.map((m) => (
                      <Item key={m.key} onSelect={() => go(`/material?q=${encodeURIComponent(m.n)}`)} icon={<Package className="h-4 w-4" />} title={m.n} sub={m.k || "tanpa kode Accurate"} right={fmt.rp(m.h)} />
                    ))}
                  </Command.Group>
                )}
                {clients.length > 0 && (
                  <Command.Group heading="CLIENT">
                    {clients.map((c) => (
                      <Item key={c.s} onSelect={() => go(`/klien/${c.s}`)} icon={<Users className="h-4 w-4" />} title={c.n} sub={`${c.l} · skor ${fmt.n2(c.f)}`} />
                    ))}
                  </Command.Group>
                )}
                {ships.length > 0 && (
                  <Command.Group heading="KAPAL">
                    {ships.map((s) => (
                      <Item key={s.k} onSelect={() => go(`/klien/${s.s}`)} icon={s.n.startsWith("TB") ? <Anchor className="h-4 w-4" /> : <Ship className="h-4 w-4" />} title={s.n} sub={s.c} right={s.d} />
                    ))}
                  </Command.Group>
                )}
              </Command.List>
              <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-ink-3">
                <span>↑↓ pilih</span>
                <span>↵ buka</span>
                <span>esc tutup</span>
                <span className="ml-auto">Hasil sesuai level akses</span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Item({ icon, title, sub, right, onSelect }: { icon: React.ReactNode; title: string; sub?: string; right?: string; onSelect: () => void }) {
  return (
    <Command.Item
      onSelect={onSelect}
      value={title + (sub ?? "")}
      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] data-[selected=true]:bg-surface-3"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{title}</span>
        {sub && <span className="block truncate text-[12px] text-ink-3">{sub}</span>}
      </span>
      {right && <span className="num shrink-0 font-mono text-[12px] text-ink-2">{right}</span>}
    </Command.Item>
  );
}

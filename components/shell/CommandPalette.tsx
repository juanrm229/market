"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "motion/react";
import { Icon, type IconName } from "@/components/icons/Icon";
import { NAV, type Perm } from "@/lib/rbac";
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
  const hit = (s: string) => !ql || s.toLowerCase().includes(ql);
  const N = ql ? 8 : 3;
  const jobs = idx?.jobs.filter((j) => hit(`${j.k} ${j.n} ${j.s}`)).slice(0, N) ?? [];
  const cons = idx?.consumables.filter((c) => hit(`${c.c} ${c.n}`)).slice(0, N) ?? [];
  const pars = idx?.params.filter((p) => hit(`${p.k} ${p.n} ${p.g}`)).slice(0, N) ?? [];
  const jobHref = (k: string) => (perms.includes("hpp.lihat") ? `/hpp?q=${encodeURIComponent(k)}` : `/harga-jual?q=${encodeURIComponent(k)}`);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/45" onClick={() => setOpen(false)} />
          <motion.div initial={{ y: 10 }} animate={{ y: 0 }} exit={{ y: 6 }} transition={{ duration: 0.16 }} className="plate relative w-full max-w-2xl overflow-hidden">
            <Command shouldFilter={false} label="Pencarian global">
              <div className="flex items-center gap-3 border-b border-rule-2 px-4">
                <Icon name="search" size={18} className="text-ink-3" />
                <Command.Input autoFocus value={q} onValueChange={setQ} placeholder="Ketik kode pekerjaan, consumable, parameter…" className="h-14 w-full bg-transparent text-[15px] outline-none placeholder:text-ink-3" />
                <kbd className="mono border border-rule-2 px-1.5 text-[10px] text-ink-3">esc</kbd>
              </div>
              <Command.List className="scroll-thin max-h-[58vh] overflow-y-auto p-2">
                <Command.Empty className="px-4 py-10 text-center text-sm text-ink-3">{idx ? "Tidak ada hasil." : "Memuat indeks…"}</Command.Empty>
                <Group title="Lembar">
                  {NAV.filter((n) => perms.includes(n.perm) && hit(`${n.label} ${n.hint}`)).map((n) => (
                    <Item key={n.href} icon={n.icon} title={n.label} sub={n.hint} onSelect={() => go(n.href)} />
                  ))}
                </Group>
                {jobs.length > 0 && (
                  <Group title="Pekerjaan">
                    {jobs.map((j) => <Item key={j.k} icon="layers" title={`${j.k} · ${j.n}`} sub={j.s} right={fmt.rp(j.a)} onSelect={() => go(jobHref(j.k))} />)}
                  </Group>
                )}
                {cons.length > 0 && (
                  <Group title="Consumable">
                    {cons.map((c) => <Item key={c.c} icon="rod" title={c.n} sub={c.c} right={c.p ? `${fmt.n(c.p)}/${c.u}` : undefined} onSelect={() => go(`/consumable?q=${encodeURIComponent(c.c)}`)} />)}
                  </Group>
                )}
                {pars.length > 0 && (
                  <Group title="Parameter">
                    {pars.map((p) => <Item key={p.k} icon="dials" title={p.n} sub={`${p.k} · ${p.g.split("(")[0].trim()}`} onSelect={() => go(`/parameter?q=${encodeURIComponent(p.k)}`)} />)}
                  </Group>
                )}
              </Command.List>
              <div className="flex items-center gap-4 border-t border-rule px-4 py-2 text-[11px] text-ink-3">
                <span>↑↓ pilih</span><span>↵ buka</span><span className="ml-auto">Hasil sesuai level akses</span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Command.Group heading={title} className="[&_[cmdk-group-heading]]:mono [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[9.5px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.2em] [&_[cmdk-group-heading]]:text-ink-3">
      {children}
    </Command.Group>
  );
}
function Item({ icon, title, sub, right, onSelect }: { icon: IconName; title: string; sub?: string; right?: string; onSelect: () => void }) {
  return (
    <Command.Item onSelect={onSelect} value={title + (sub ?? "")} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-[13.5px] data-[selected=true]:bg-plate-3">
      <Icon name={icon} size={18} className="shrink-0 text-ink-3" />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{title}</span>
        {sub && <span className="block truncate text-[12px] text-ink-3">{sub}</span>}
      </span>
      {right && <span className="num mono shrink-0 text-[12px] text-ink-2">{right}</span>}
    </Command.Item>
  );
}

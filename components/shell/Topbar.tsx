"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@/components/icons/Icon";
import { NavLinks } from "./NavLinks";
import { Logo } from "./Logo";
import { NAV, ROLE_META, type Viewer } from "@/lib/rbac";

export function openCommand() {
  window.dispatchEvent(new CustomEvent("mnb:cmdk"));
}

export function Topbar({ viewer }: { viewer: Viewer }) {
  const path = usePathname();
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => setTheme((document.documentElement.dataset.theme as "dark" | "light") ?? "light"), []);
  const toggle = () => {
    const t = theme === "dark" ? "light" : "dark";
    setTheme(t);
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("mnb-theme", t); } catch {}
  };
  const idx = Math.max(0, NAV.findIndex((n) => (n.href === "/" ? path === "/" : path.startsWith(n.href))));
  const cur = NAV[idx];
  const initials = viewer.name.split(/\s+/).map((w) => w[0]).filter((c) => /[A-Za-z]/.test(c ?? "")).slice(0, 2).join("").toUpperCase() || "U";
  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-rule bg-[color-mix(in_oklab,var(--paper)_88%,transparent)] px-4 backdrop-blur-md sm:px-6">
        <button className="btn btn-icon lg:hidden" onClick={() => setDrawer(true)} aria-label="Buka menu"><Icon name="menu" size={18} /></button>
        <div className="mono hidden text-[10.5px] uppercase tracking-[0.18em] text-ink-3 sm:block">
          Lembar <b className="text-ink">{String(idx + 1).padStart(2, "0")}</b>/{String(NAV.length).padStart(2, "0")} · <span className="text-ink-2">{cur?.label}</span>
        </div>
        <button onClick={openCommand} className="group ml-auto flex h-9 w-full max-w-sm items-center gap-2.5 border border-rule-2 bg-plate px-3 text-left text-[13px] text-ink-3 transition-colors hover:border-ink-2">
          <Icon name="search" size={16} />
          <span className="flex-1 truncate">Cari pekerjaan, consumable, parameter…</span>
          <kbd className="mono hidden border border-rule-2 px-1.5 text-[10px] sm:block">⌘K</kbd>
        </button>
        <button className="btn btn-icon" onClick={toggle} aria-label="Ganti tema" title={theme === "dark" ? "Mode terang" : "Mode gelap"}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
        </button>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)} className="grid h-9 w-9 place-items-center bg-ink text-[12px] font-semibold text-paper" aria-label="Akun">{initials}</button>
          <AnimatePresence>
            {menu && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="plate absolute right-0 top-11 z-40 w-64 p-3" onMouseLeave={() => setMenu(false)}>
                <div className="text-[13.5px] font-semibold">{viewer.name}</div>
                <div className="truncate text-[12px] text-ink-3">{viewer.email}</div>
                <div className="mt-2 inline-flex items-center gap-1.5 border border-rule-2 px-2 py-0.5 text-[11px]"><i className="h-2 w-2" style={{ background: ROLE_META[viewer.role].color }} />{ROLE_META[viewer.role].label}{viewer.demo ? " · demo" : ""}</div>
                <form action="/api/auth/logout" method="post" className="mt-3"><button className="btn w-full !justify-start"><Icon name="arrow-ne" size={15} className="rotate-90" />Keluar</button></form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/45" onClick={() => setDrawer(false)} />
            <motion.div className="absolute inset-y-0 left-0 w-[280px] overflow-y-auto border-r border-rule-2 bg-plate p-4" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "tween", duration: 0.2 }}>
              <div className="mb-6 flex items-center gap-3">
                <Logo />
                <div className="display flex-1 text-[26px] uppercase">MNB</div>
                <button className="btn btn-icon btn-sm" onClick={() => setDrawer(false)} aria-label="Tutup menu"><Icon name="close" size={16} /></button>
              </div>
              <NavLinks perms={viewer.perms} onNavigate={() => setDrawer(false)} marker={false} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

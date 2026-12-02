"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LogOut, Menu, Moon, Search, Sun, X } from "lucide-react";
import { NavLinks } from "./NavLinks";
import { Logo } from "./Logo";
import { ROLE_META, type Viewer } from "@/lib/rbac";

export function openCommand() {
  window.dispatchEvent(new CustomEvent("mnb:cmdk"));
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("id-ID", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date()));
  return h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
}

export function Topbar({ viewer }: { viewer: Viewer }) {
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [hello, setHello] = useState("Halo");
  useEffect(() => {
    setTheme((document.documentElement.dataset.theme as "dark" | "light") ?? "light");
    setHello(greeting());
  }, []);
  const toggle = () => {
    const t = theme === "dark" ? "light" : "dark";
    setTheme(t);
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("mnb-theme", t); } catch {}
  };
  const first = viewer.name.split(/[\s(]/)[0] || viewer.name;
  const initials = viewer.name.split(/\s+/).map((w) => w[0]).filter((c) => /[A-Za-z]/.test(c ?? "")).slice(0, 2).join("").toUpperCase() || "U";
  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-[72px] items-center gap-3 bg-[color-mix(in_oklab,var(--bg)_80%,transparent)] px-4 backdrop-blur-xl sm:px-6 lg:top-0 lg:px-2">
        <button className="btn !p-2.5 lg:hidden" onClick={() => setDrawer(true)} aria-label="Buka menu"><Menu className="h-5 w-5" /></button>
        <div className="hidden min-w-0 md:block">
          <div className="text-[12px] text-ink-3">{hello},</div>
          <div className="truncate text-[17px] font-semibold tracking-tight">{first} <span className="font-normal text-ink-3">· {ROLE_META[viewer.role].label}</span></div>
        </div>
        <button onClick={openCommand} className="ml-auto flex h-11 w-full max-w-sm items-center gap-3 rounded-full border border-line bg-surface px-4 text-left text-[13px] text-ink-3 shadow-[var(--shadow)] transition hover:border-line-2">
          <Search className="h-4 w-4" />
          <span className="flex-1 truncate">Cari pekerjaan, material, kapal…</span>
          <kbd className="hidden rounded-md border border-line-2 px-1.5 font-mono text-[10px] sm:block">⌘K</kbd>
        </button>
        <button className="arrow-btn !h-11 !w-11 hover:!rotate-0" onClick={toggle} aria-label="Ganti tema" title={theme === "dark" ? "Mode terang" : "Yard OS (gelap)"}>
          {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)} className="grid h-11 w-11 place-items-center rounded-full bg-pill text-[13px] font-semibold text-pill-ink" aria-label="Akun">{initials}</button>
          <AnimatePresence>
            {menu && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="tile absolute right-0 top-14 z-40 w-64 p-3" onMouseLeave={() => setMenu(false)}>
                <div className="px-1 text-[13.5px] font-semibold">{viewer.name}</div>
                <div className="truncate px-1 text-[12px] text-ink-3">{viewer.email}</div>
                <div className="mt-2 px-1"><span className="chip" style={{ borderColor: ROLE_META[viewer.role].color, color: ROLE_META[viewer.role].color }}>{ROLE_META[viewer.role].label}{viewer.demo ? " · demo" : ""}</span></div>
                <form action="/api/auth/logout" method="post" className="mt-3">
                  <button className="btn w-full !justify-start"><LogOut className="h-4 w-4" />Keluar</button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDrawer(false)} />
            <motion.div className="absolute inset-y-0 left-0 w-[280px] overflow-y-auto bg-surface p-4" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", stiffness: 400, damping: 40 }}>
              <div className="mb-6 flex items-center gap-3">
                <Logo />
                <div className="flex-1 text-[15px] font-semibold">MNB Yard OS</div>
                <button className="btn !p-2" onClick={() => setDrawer(false)} aria-label="Tutup menu"><X className="h-4 w-4" /></button>
              </div>
              <NavLinks perms={viewer.perms} onNavigate={() => setDrawer(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

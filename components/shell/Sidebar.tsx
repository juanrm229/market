import Link from "next/link";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";
import { ROLE_META, type Viewer } from "@/lib/rbac";

export function Sidebar({ viewer }: { viewer: Viewer }) {
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-[252px] shrink-0 flex-col border-r border-rule-2 bg-plate lg:flex">
      <div className="draft-rule" aria-hidden />
      <Link href="/" className="flex items-center gap-3 px-5 pb-5 pt-5">
        <Logo />
        <div className="leading-none">
          <div className="display text-[26px] uppercase">MNB</div>
          <div className="mono mt-1 text-[9.5px] uppercase tracking-[0.18em] text-ink-3">Acuan Harga Galangan</div>
        </div>
      </Link>
      <div className="scroll-thin flex-1 overflow-y-auto pl-2 pr-0 pt-2">
        <NavLinks perms={viewer.perms} />
      </div>
      <div className="m-3 mr-[26px] border border-rule bg-plate-2 p-3">
        <div className="mono text-[9.5px] uppercase tracking-[0.18em] text-ink-3">Masuk sebagai</div>
        <div className="mt-1 truncate text-[13px] font-semibold">{viewer.name}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-ink-2">
          <i className="inline-block h-2 w-2" style={{ background: ROLE_META[viewer.role].color }} />
          {ROLE_META[viewer.role].label}
          {viewer.demo && <span className="mono text-[9.5px] uppercase text-ink-3">· demo</span>}
        </div>
      </div>
    </aside>
  );
}

import { Archive, LayoutGrid, Package, Radar, Receipt, ShieldCheck, Ship, Users, Workflow, type LucideIcon } from "lucide-react";
const MAP: Record<string, LucideIcon> = { Archive, LayoutGrid, Package, Radar, Receipt, ShieldCheck, Ship, Users, Workflow };
export function NavIcon({ name, className }: { name: string; className?: string }) {
  const I = MAP[name] ?? LayoutGrid;
  return <I className={className} strokeWidth={1.75} />;
}

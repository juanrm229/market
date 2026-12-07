import { Icon, type IconName } from "@/components/icons/Icon";
import { Chip, Plate } from "@/components/ui/kit";

const ic = (name: IconName) =>
  function I({ className }: { className?: string }) {
    return <Icon name={name} size={16} className={className} />;
  };
export const Search = ic("search");
export const Lock = ic("lock");
export const RotateCcw = ic("reset");
export const Save = ic("save");
export const Pencil = ic("edit");
export const Plus = ic("plus");
export const X = ic("close");

export function Tile({ no, title, action, children, className }: { no?: string; title?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return <Plate no={no} title={title} action={action} className={className}>{children}</Plate>;
}
export function StatusPill({ tone, children }: { tone?: "good" | "warn" | "bad" | "muted" | "info"; children: React.ReactNode }) {
  return <Chip tone={tone === "muted" ? undefined : tone}>{children}</Chip>;
}

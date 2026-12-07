import { ModeBanner } from "@/components/ui/kit";

export function PanelModeBanner({ mode, error }: { mode: string; error?: string }) {
  return <ModeBanner items={[{ name: "Control Panel", mode, error }]} />;
}

"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { resync } from "@/app/actions";

export function ResyncButton() {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button className="btn" disabled={pending} onClick={() => start(async () => { const r = await resync(); r.ok ? toast.success(r.message) : toast.error(r.message); router.refresh(); })}>
      <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />Sinkron ulang
    </button>
  );
}

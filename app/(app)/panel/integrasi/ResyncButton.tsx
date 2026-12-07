"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons/Icon";
import { reloadEngine, testAccurate } from "@/app/actions";

export function IntegrationActions({ canTest }: { canTest: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={pending} onClick={() => start(async () => { const r = await reloadEngine(); setMsg({ ok: r.ok, text: r.message }); router.refresh(); })}>
          <Icon name="refresh" size={16} className={pending ? "animate-spin" : ""} />Muat ulang Kalkulator HPP
        </button>
        {canTest && (
          <button className="btn" disabled={pending} onClick={() => start(async () => { const r = await testAccurate(); setMsg({ ok: r.ok, text: r.message }); })}>
            <Icon name="cloud" size={16} />Tes koneksi Accurate
          </button>
        )}
      </div>
      {msg && <p className={`mt-2 text-[12.5px] ${msg.ok ? "text-good" : "text-bad"}`} role="status">{msg.text}</p>}
    </div>
  );
}

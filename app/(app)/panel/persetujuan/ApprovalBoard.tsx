"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import type { Approval } from "@/lib/panel";
import { decide } from "@/app/actions";
import { fmt } from "@/lib/format";
import { StatusPill, Tile } from "@/components/ui/primitives";

type F = "MENUNGGU" | "SEMUA" | "DISETUJUI" | "DITOLAK";

export function ApprovalBoard({ approvals, canDecide }: { approvals: Approval[]; canDecide: boolean }) {
  const [f, setF] = useState<F>(canDecide ? "MENUNGGU" : "SEMUA");
  const rows = useMemo(() => (f === "SEMUA" ? approvals : approvals.filter((a) => a.status === f)), [approvals, f]);
  const count = (s: F) => (s === "SEMUA" ? approvals.length : approvals.filter((a) => a.status === s).length);
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {(["MENUNGGU", "DISETUJUI", "DITOLAK", "SEMUA"] as F[]).map((s) => (
          <button key={s} onClick={() => setF(s)} className={`rounded-full px-4 py-1.5 text-[12.5px] transition ${f === s ? "bg-pill text-pill-ink" : "bg-surface text-ink-2 hover:text-ink"}`}>
            {s.charAt(0) + s.slice(1).toLowerCase()} <span className="num opacity-60">{count(s)}</span>
          </button>
        ))}
      </div>
      {!rows.length && <Tile><p className="py-10 text-center text-[13.5px] text-ink-3">Tidak ada pengajuan pada filter ini.</p></Tile>}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {rows.map((a) => <Card key={a.id} a={a} canDecide={canDecide} />)}
      </div>
    </div>
  );
}

function Card({ a, canDecide }: { a: Approval; canDecide: boolean }) {
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const gap = a.diajukan - a.minimum;
  const disc = a.acuan ? 1 - a.diajukan / a.acuan : 0;
  const act = (status: "DISETUJUI" | "DITOLAK") =>
    start(async () => {
      const r = await decide(a.id, status, note);
      if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.message);
    });
  return (
    <Tile className={a.status === "MENUNGGU" ? "tile-glow" : ""}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[11px] text-ink-3">{a.id} · {a.waktu}</div>
          <div className="mt-1 text-[18px] font-semibold leading-tight">{a.kapal}</div>
          <div className="text-[12.5px] text-ink-2">{a.owner || "—"} · {a.jenis}</div>
        </div>
        <StatusPill tone={a.status === "MENUNGGU" ? "warn" : a.status === "DISETUJUI" ? "good" : "bad"}>{a.status}</StatusPill>
      </div>
      <div className="num mt-4 grid grid-cols-3 gap-2 text-[12px]">
        <div className="rounded-2xl bg-surface-2 p-3"><div className="text-ink-3">Acuan</div><div className="text-[14px] font-semibold">{fmt.rpc(a.acuan)}</div></div>
        <div className="rounded-2xl bg-surface-2 p-3"><div className="text-ink-3">Minimum</div><div className="text-[14px] font-semibold">{fmt.rpc(a.minimum)}</div></div>
        <div className="tile-accent rounded-2xl p-3"><div className="opacity-70">Diajukan</div><div className="text-[14px] font-semibold">{fmt.rpc(a.diajukan)}</div></div>
      </div>
      <div className="num mt-2 text-[12.5px] text-ink-2">Selisih ke minimum <b className="text-bad">{fmt.rp(gap)}</b> · diskon dari acuan <b className="text-ink">{fmt.pct(disc, false)}</b></div>
      <p className="mt-3 rounded-2xl border border-line p-3 text-[13px] leading-relaxed">“{a.alasan}”<span className="mt-1 block text-[11.5px] text-ink-3">— {a.pemohon}</span></p>
      {a.status !== "MENUNGGU" && (
        <div className="mt-3 text-[12.5px] text-ink-2">Diputuskan oleh <b className="text-ink">{a.oleh}</b> · {a.waktuKeputusan}{a.catatan && <> · “{a.catatan}”</>}</div>
      )}
      {a.status === "MENUNGGU" && canDecide && (
        <div className="mt-4 space-y-2">
          <input className="input" placeholder="Catatan keputusan (wajib bila ditolak)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <button className="btn" disabled={pending} onClick={() => act("DITOLAK")}><X className="h-4 w-4" />Tolak</button>
            <button className="btn btn-primary" disabled={pending} onClick={() => act("DISETUJUI")}><Check className="h-4 w-4" />Setujui</button>
          </div>
        </div>
      )}
    </Tile>
  );
}

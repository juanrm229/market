"use client";
import { useMemo, useState } from "react";
import type { ClientScore } from "@/lib/types";
import { computeScore, levelOf } from "@/lib/engine/scoring";
import { fmt } from "@/lib/format";
import { LevelBadge, Tile } from "@/components/ui/primitives";

/** Simulator "what-if" (seperti kolom kuning di CLIENT 360): ubah perilaku → lihat skor & level baru. */
export function WhatIf({ client: c }: { client: ClientScore }) {
  const [telat, setTelat] = useState(Math.round(c.telatBayar ?? 0));
  const [margin, setMargin] = useState(Math.round(c.margin ?? 20));
  const [kontribusi, setKontribusi] = useState(+(c.kontribusi ?? 1).toFixed(1));
  const [nProject, setNProject] = useState(c.jumlahProject);
  const sim = useMemo(() => {
    const tipe = nProject >= 2 ? "REPEATED" : "NEW";
    return computeScore({
      tipe, avgNilai: c.totalNilai / Math.max(1, c.jumlahProject), fleet: c.fleet, top: "", legal: 3, background: 3, dokTek: 5, decision: null,
      kontribusi, margin, telat, revisi: 0, tagih: 1, cancel: 0, schedule: 0, qc: 0, intervensi: 0, pic: "C", claim: 0, lama: c.lama ?? 1, referral: false,
    });
  }, [telat, margin, kontribusi, nProject, c]);
  const lv = levelOf(sim.final);
  const S = ({ label, v, set, min, max, step = 1, unit }: { label: string; v: number; set: (n: number) => void; min: number; max: number; step?: number; unit: string }) => (
    <label className="block">
      <span className="mb-1 flex justify-between text-[12px] text-ink-2">{label}<b className="num text-ink">{v}{unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set(+e.target.value)} className="w-full accent-[var(--pill)]" />
    </label>
  );
  return (
    <Tile className="lg:col-span-7" no="Simulator what-if" title="Bagaimana jika perilaku client berubah?">
      <div className="grid gap-6 sm:grid-cols-[1fr_200px]">
        <div className="space-y-4">
          <S label="Rata-rata telat bayar" v={telat} set={setTelat} min={0} max={60} unit=" hr" />
          <S label="Rata-rata margin" v={margin} set={setMargin} min={5} max={40} unit="%" />
          <S label="Kontribusi omset" v={kontribusi} set={setKontribusi} min={0} max={20} step={0.5} unit="%" />
          <S label="Jumlah project" v={nProject} set={setNProject} min={1} max={10} unit="" />
        </div>
        <div className="tile-accent flex flex-col justify-center rounded-[20px] p-5 text-center">
          <div className="text-[12px] opacity-70">Skor simulasi</div>
          <div className="num text-[44px] font-semibold leading-none tracking-tight">{fmt.n2(sim.final)}</div>
          <div className="mt-2 text-[12px] opacity-70">sekarang {fmt.n2(c.final)}</div>
          <div className="mt-3 flex justify-center"><span className="rounded-full bg-[var(--accent-ink)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)]">{lv.level}</span></div>
        </div>
      </div>
      <p className="mt-3 text-[11.5px] text-ink-3">Simulasi memakai bobot & ambang tab PARAMETER; komponen lain dianggap netral. <LevelBadge level={c.level} /> saat ini.</p>
    </Tile>
  );
}

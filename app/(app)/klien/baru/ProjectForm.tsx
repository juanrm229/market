"use client";
import { useActionState, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Send } from "lucide-react";
import { addProject, type ActionResult } from "@/app/actions";
import { fmt } from "@/lib/format";
import { LevelBadge, Tile } from "@/components/ui/primitives";

const TOP = ["DP 50%, Final sebelum kapal keluar", "DP 30%, Progress 40%, Final 30% sebelum kapal keluar", "DP 0%, Final 100% sebelum kapal keluar", "DP 30%, Progress 40%, Final 30% (30 hari setelah keluar)", "DP 50%, Final 50% (30 hari setelah keluar)"];
const JENIS = ["Tug Boat", "Barge", "Oil Barge", "SPOB", "LCT", "Crew Boat", "Accommodation Work Barge", "Crane Barge"];
const SKALA = [["SB", "Sangat baik"], ["B", "Baik"], ["C", "Cukup"], ["K", "Kurang"], ["KS", "Kurang sekali"]];

export function ProjectForm({ clients }: { clients: { name: string; tipe: string; final: number; level: string; n: number }[] }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(addProject, null);
  const [perusahaan, setPerusahaan] = useState("");
  const match = useMemo(() => {
    const n = perusahaan.trim().toUpperCase().replace(/\s+/g, " ").replace(/^PT[.\s]+/, "PT. ");
    return n.length > 3 ? clients.find((c) => c.name === n) ?? null : null;
  }, [perusahaan, clients]);
  useEffect(() => {
    if (!state) return;
    if (!state.ok) toast.error(state.message);
    else if (state.demo) toast.warning(state.message);
    else toast.success(state.message);
  }, [state]);
  const F = ({ name, label, type = "text", span, ph, req }: { name: string; label: string; type?: string; span?: boolean; ph?: string; req?: boolean }) => (
    <label className={`block text-[12px] font-medium text-ink-2 ${span ? "sm:col-span-2" : ""}`}>{label}{req && " *"}
      <input name={name} type={type} placeholder={ph} required={req} className="input input-yellow mt-1" />
    </label>
  );
  const S = ({ name, label, options, span }: { name: string; label: string; options: (string | string[])[]; span?: boolean }) => (
    <label className={`block text-[12px] font-medium text-ink-2 ${span ? "sm:col-span-2" : ""}`}>{label}
      <select name={name} className="input input-yellow mt-1" defaultValue="">
        <option value="">—</option>
        {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
      </select>
    </label>
  );
  return (
    <form action={action} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        <Tile no="1 · Perusahaan" title="Data client">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-[12px] font-medium text-ink-2 sm:col-span-2">Perusahaan client *
              <input name="perusahaan" required list="clients" value={perusahaan} onChange={(e) => setPerusahaan(e.target.value)} className="input input-yellow mt-1" placeholder="PT. …" />
              <datalist id="clients">{clients.map((c) => <option key={c.name} value={c.name} />)}</datalist>
            </label>
            <F name="contact" label="Contact person" />
            <F name="telp" label="Telp" />
            <F name="email" label="Email" type="email" />
            <F name="alamat" label="Alamat" />
            <F name="legal" label="Dokumen legal (kode)" ph="1,2,4 · 1 Izin usaha 2 NPWP 3 CSMS 4 No rek 5 Kontrak" span />
            <F name="dokTeknis" label="Dok. teknis (kode)" ph="1,2,3 · 1 Ship particular 2 Surat laut 3 Repair list" />
            <F name="background" label="Background media (kode)" ph="1 Website 2 LinkedIn 3 Instagram" />
            <F name="fleet" label="Jumlah fleet" type="number" />
            <F name="referensi" label="Referensi" />
          </div>
        </Tile>
        <Tile no="2 · Kapal & jadwal" title="Project">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <F name="kapal" label="Project / nama kapal" req ph="TB. …" />
            <S name="jenisKapal" label="Jenis kapal" options={JENIS} />
            <S name="klass" label="Class" options={["BKI", "ABS", "Non class", "KI"]} />
            <S name="statusDocking" label="Status docking" options={[["SS", "SS · Special survey"], ["IS", "IS · Intermediate"], ["AS", "AS · Annual"], ["OH", "Occasional / repair"]]} />
            <F name="periode" label="Periode" type="month" />
            <F name="planArrival" label="Plan arrival" type="date" />
            <F name="naikDock" label="Naik dock" type="date" />
            <F name="turunDock" label="Turun dock" type="date" />
            <F name="durasiPlan" label="Durasi plan (hari)" type="number" />
          </div>
        </Tile>
        <Tile no="3 · Finansial & penilaian" title="Nilai & perilaku">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <F name="nilai" label="Nilai project (Rp)" type="number" req />
            <F name="margin" label="Margin aktual (%)" type="number" />
            <S name="top" label="Term of payment" options={TOP} span />
            <S name="survey" label="Survey kepuasan" options={SKALA} />
            <S name="pic" label="Komunikasi PIC" options={SKALA} />
            <S name="referral" label="Referral" options={["Ya", "Tidak"]} />
          </div>
        </Tile>
      </div>
      <div className="lg:col-span-4">
        <div className="space-y-4 lg:sticky lg:top-20">
          <Tile glow no="Cek otomatis" title={match ? "Client sudah terdaftar" : perusahaan.length > 3 ? "Client baru" : "Isi nama perusahaan"}>
            {match ? (
              <div className="space-y-2 text-[13px]">
                <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-good" />REPEATED · project ke-{match.n + 1}</div>
                <div className="flex items-center gap-2">Skor saat ini <b className="num">{fmt.n2(match.final)}</b> <LevelBadge level={match.level} /></div>
              </div>
            ) : (
              <p className="text-[13px] text-ink-2">{perusahaan.length > 3 ? "Akan dinilai sebagai NEW (dari potensi: commercial, credibility, technical)." : "Nama dicocokkan dengan daftar client (alias/typo digabung otomatis di sheet)."}</p>
            )}
          </Tile>
          <button className="btn btn-primary h-12 w-full !text-[15px]" disabled={pending}><Send className="h-4 w-4" />{pending ? "Mengirim…" : "Simpan ke DATA PROJECT"}</button>
          {state?.ok && <p className="text-[12.5px] text-ink-2">{state.message}</p>}
        </div>
      </div>
    </form>
  );
}

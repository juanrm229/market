"use client";
import { Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { animate, motion } from "motion/react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Copy, Download, Plus, Printer, RotateCcw, Save, Search, Trash2 } from "lucide-react";
import {
  BLASTING, DEFAULT_INPUT, JENIS_KAPAL, KLASIFIKASI, KONDISI, SKENARIO, SURVEY, WAKTU,
  estimate, priceIndex, type EstimateInput, type EstimateResult,
} from "@/lib/engine/estimasi";
import type { PublishedPrice, WorkloadModel } from "@/lib/types";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Meter, StatusPill, Tile } from "@/components/ui/primitives";
import { requestApproval, saveEstimate } from "@/app/actions";

interface Props {
  published: PublishedPrice[];
  model: WorkloadModel;
  hpp: Record<string, number> | null;
  periodId: string;
  canRequest: boolean;
}

const JENIS_ALIAS: Record<string, EstimateInput["jenis"]> = {
  "tug boat": "Tugboat (TB)", tugboat: "Tugboat (TB)", tb: "Tugboat (TB)", "crew boat": "Tugboat (TB)",
  barge: "Tongkang / Barge (BG)", tongkang: "Tongkang / Barge (BG)", "oil barge": "Oil Barge (OB)", spob: "SPOB", lct: "LCT",
  "accommodation work barge": "AWB / Accommodation barge", "crane barge": "Crane / Split barge (CB)",
};

export function Estimator(props: Props) {
  return (
    <Suspense fallback={null}>
      <EstimatorInner {...props} />
    </Suspense>
  );
}

function EstimatorInner({ published, model, hpp, periodId, canRequest }: Props) {
  const params = useSearchParams();
  const [input, setInput] = useState<EstimateInput>(DEFAULT_INPUT);
  const [diskon, setDiskon] = useState(0);
  const prices = useMemo(() => priceIndex(published), [published]);
  const deferred = useDeferredValue(input);
  const res = useMemo(() => estimate(deferred, model, prices), [deferred, model, prices]);

  // Prefill dari pipeline / client 360 (?kapal=&owner=&jenis=)
  useEffect(() => {
    const kapal = params.get("kapal");
    if (!kapal) return;
    const jenisRaw = (params.get("jenis") ?? "").toLowerCase();
    const exact = JENIS_KAPAL.find((j) => j.label.toLowerCase() === jenisRaw)?.label;
    const jenis = exact ?? JENIS_ALIAS[jenisRaw] ?? (kapal.startsWith("BG") ? "Tongkang / Barge (BG)" : kapal.startsWith("OB") ? "Oil Barge (OB)" : "Tugboat (TB)");
    const barge = jenis !== "Tugboat (TB)";
    setInput((i) => ({ ...i, namaKapal: kapal, owner: params.get("owner") ?? "", jenis, ...(barge ? { L: 76.2, B: 22, D: 4.9 } : {}) }));
    toast.info(`Data ${kapal} diisi dari pipeline. Lengkapi L, B, D sesuai surat ukur.`);
  }, [params]);

  const set = <K extends keyof EstimateInput>(k: K, v: EstimateInput[K]) => setInput((i) => ({ ...i, [k]: v }));

  const hppTotal = useMemo(() => {
    if (!hpp) return { total: 0, missing: 0 };
    let missing = 0;
    const total = res.lines.reduce((s, l) => {
      if (!l.volume || !l.kode) return s;
      const h = hpp[l.kode.toUpperCase()];
      if (h === undefined) {
        // item harga pasar RB tanpa HPP: pakai minimum sebagai proksi biaya
        missing++;
        return s + l.jumlahMinimum;
      }
      return s + h * l.volume;
    }, 0);
    return { total, missing };
  }, [res.lines, hpp]);

  const tawar = res.total.acuan * (1 - diskon / 100);
  const belowMin = tawar < res.total.minimum - 1;
  const margin = tawar ? 1 - hppTotal.total / tawar : 0;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
      {/* ═══════════ PANEL INPUT ═══════════ */}
      <div className="no-print xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto scroll-thin xl:pr-1">
        <InputPanel input={input} set={set} reset={() => setInput(DEFAULT_INPUT)} res={res} />
      </div>

      {/* ═══════════ HASIL ═══════════ */}
      <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-1 gap-4 2xl:grid-cols-5">
          <Tile glow className="2xl:col-span-3" no="TOTAL PENAWARAN · BELUM PPN" title={res.judul}>
            <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
              <div>
                <div className="text-[12px] text-ink-2">Harga acuan</div>
                <div className="num text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-[46px]">
                  <AnimatedRp value={res.total.acuan} />
                </div>
              </div>
              <div className="pb-1">
                <div className="text-[12px] text-ink-2">Batas minimum</div>
                <div className="num text-[20px] font-semibold"><AnimatedRp value={res.total.minimum} /></div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-4">
              <MiniKV k="Termasuk PPN 11%" v={fmt.rp(res.total.ppn)} />
              <MiniKV k="All-in / m² blasting" v={fmt.rp(res.total.perM2)} />
              <MiniKV k="Hari dock" v={`${res.volume.hariDock} hr (${res.volume.hariLo}–${res.volume.hariHi})`} />
              <MiniKV k="Periode harga" v={periodId || "—"} mono />
            </div>
            <div className="mt-4 space-y-2">
              {res.seksi.map((s) => (
                <div key={s.nama} className="flex items-center gap-3 text-[12.5px]">
                  <span className="w-40 shrink-0 text-ink-2">{s.nama}</span>
                  <Meter value={s.acuan} max={Math.max(1, res.total.acuan)} color="var(--accent)" />
                  <span className="num w-32 shrink-0 text-right">{fmt.rp(s.acuan)}</span>
                </div>
              ))}
            </div>
          </Tile>

          <Tile className="2xl:col-span-2" no="SIMULASI NEGOSIASI" title={hpp ? "Harga tawar vs minimum & HPP" : "Harga tawar vs batas minimum"}>
            <label className="flex items-center justify-between text-[12.5px] text-ink-2">
              Diskon dari acuan <span className="num font-mono text-ink">{diskon.toFixed(1)}%</span>
            </label>
            <input type="range" min={0} max={25} step={0.5} value={diskon} onChange={(e) => setDiskon(+e.target.value)} className="mt-2 w-full accent-[var(--accent)]" aria-label="Diskon" />
            <div className="num mt-3 text-[26px] font-semibold tracking-tight">{fmt.rp(tawar)}</div>
            <div className="mt-2">
              {belowMin ? (
                <StatusPill tone="bad">Di bawah minimum {fmt.rpc(res.total.minimum - tawar)} — wajib persetujuan Lead Marketing</StatusPill>
              ) : (
                <StatusPill tone="good">Di atas harga minimum (ruang {fmt.rpc(tawar - res.total.minimum)})</StatusPill>
              )}
            </div>
            {hpp && (
              <div className="mt-4 rounded-2xl bg-surface-2 p-3 text-[12.5px]">
                <div className="flex justify-between text-ink-2"><span>Estimasi HPP</span><span className="num text-ink">{fmt.rp(hppTotal.total)}</span></div>
                <div className="mt-1 flex justify-between text-ink-2"><span>Margin kotor</span><span className={cn("num font-semibold", margin < 0.15 ? "text-bad" : "text-good")}>{fmt.pct(margin, false)}</span></div>
                <Meter className="mt-2" value={Math.max(0, margin)} max={0.6} color={margin < 0.15 ? "var(--bad)" : "var(--good)"} />
                {hppTotal.missing > 0 && <div className="mt-2 text-[11px] text-ink-3">{hppTotal.missing} item harga pasar RB belum punya HPP — memakai harga minimum sebagai proksi.</div>}
              </div>
            )}
            {belowMin && canRequest && <RequestApproval res={res} input={input} tawar={tawar} />}
            <Actions res={res} input={input} hppTotal={hpp ? hppTotal.total : null} />
          </Tile>
        </div>

        <div className="grid grid-cols-1 gap-4 2xl:grid-cols-5">
          <Tile className="2xl:col-span-3" no="01 — LUASAN" title="Luasan lambung (m²)" source="staff">
            <ShipDiagram input={deferred} res={res} />
            <div className="mt-3 overflow-x-auto scroll-thin">
              <table className="dt w-full min-w-[520px]">
                <thead><tr><th>Area</th><th className="text-right">Dipakai</th><th className="text-right">Standar RB</th><th className="text-right">Geometris</th><th className="text-right">Rentang wajar</th></tr></thead>
                <tbody className="num">
                  <AreaRow c="var(--s1)" label="Bottom / bawah air" a={res.luas.bottom.pakai} b={res.luas.bottom.rb} g={res.luas.bottom.geo} r={`${fmt.n(res.luas.bottom.lo)} – ${fmt.n(res.luas.bottom.hi)}`} />
                  <AreaRow c="var(--s2)" label="Topside" a={res.luas.topside.pakai} b={res.luas.topside.rb} g={res.luas.topside.geo} r={`${fmt.n(res.luas.topside.lo)} – ${fmt.n(res.luas.topside.hi)}`} />
                  <AreaRow c="var(--s3)" label="Bulwark" a={res.luas.bulwark.pakai} b={res.luas.bulwark.pakai} g={res.luas.bulwark.pakai} r={`${fmt.n1(res.luas.bulwark.panjang)} m × ${fmt.n2(res.luas.bulwark.tinggi)} m`} />
                  <AreaRow c="var(--s4)" label="Main deck" a={res.luas.deck.pakai} b={res.luas.deck.rb} g={res.luas.deck.pakai} r={input.deck ? `N = ${fmt.n2(res.coef.N)}` : "tidak dikerjakan"} />
                  <AreaRow label="Sekrap" a={res.luas.sekrap} r={input.sekrap ? "= bottom" : "tidak"} />
                  <AreaRow label="Cuci air tawar" a={res.luas.cuci} r={input.cuci ? "bottom + topside + bulwark" : "tidak"} />
                  <tr className="font-semibold"><td>TOTAL BLASTING</td><td className="text-right">{fmt.n(res.luas.totalBlasting.pakai)}</td><td className="text-right">{fmt.n(res.luas.totalBlasting.rb)}</td><td className="text-right">{fmt.n(res.luas.totalBlasting.geo)}</td><td /></tr>
                </tbody>
              </table>
            </div>
          </Tile>

          <Tile className="2xl:col-span-2" no="02 — VOLUME LAIN" title="Volume turunan model" source="staff">
            <div className="grid grid-cols-2 gap-2.5">
              <Vol k="Hari di dock" v={res.volume.hariDock} u="hari" d={`P25–P75: ${res.volume.hariLo}–${res.volume.hariHi}`} />
              <Vol k="Hari sandar" v={res.volume.hariSandar} u="hari" d={input.hariSandar !== null ? "input" : "median RB"} />
              <Vol k="Zinc anode" v={res.volume.zinc} u="pcs" d="a + b × bottom" />
              <Vol k="Replating" v={res.volume.replating} u="kg" d={input.skenario.split(" (")[0]} />
              <Vol k="Air tawar" v={res.volume.air} u="ton" d={`${fmt.n2(res.coef.airPerHari)} ton/hari dock`} />
              <Vol k="Limbah B3" v={res.volume.limbah} u="ton" d={`${fmt.n1(res.coef.limbahPerM2 * 1000)} kg/m² blasting`} dec />
              <Vol k="Listrik & security" v={res.volume.listrik} u="hari" d="dock + sandar" />
              <Vol k="Model" v={res.coef.n} u="proyek" d={`${res.grup} · deviasi ${fmt.pct(res.coef.mape, false)}`} />
            </div>
            <div className={cn("mt-3 flex items-start gap-2 rounded-xl border p-3 text-[12.5px]", res.cekDimensi.ok ? "border-line text-ink-2" : "border-[color-mix(in_oklab,var(--warn)_40%,transparent)] text-ink")}>
              {res.cekDimensi.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--warn)" }} />}
              <span><b>{res.cekDimensi.ok ? "OK" : "PERINGATAN"}:</b> {res.cekDimensi.pesan}</span>
            </div>
          </Tile>
        </div>

        <div id="rincian">
          <Tile no="03 — RINCIAN BIAYA (FORMAT RB)" title="I–III otomatis dari volume · IV pekerjaan lain dari daftar harga terbit" source={["staff", "hpp"]}>
            <LinesTable res={res} />
            <ExtraPicker published={published} extra={input.extra} onChange={(extra) => set("extra", extra)} />
          </Tile>
        </div>

        <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
          <Tile no="04 — SKENARIO REPLATING" title="Anggaran wajar sebelum survey / UT">
            <table className="dt w-full">
              <thead><tr><th>Skenario</th><th className="text-right">kg</th><th className="text-right">Replating</th><th className="text-right">Total</th></tr></thead>
              <tbody className="num">
                {res.skenario.map((s, i) => {
                  const active = (i === 0 && input.skenario.startsWith("Tanpa")) || (input.skenario.startsWith("Sesuai") && i === KONDISI.indexOf(input.kondisi) + 1);
                  return (
                    <tr
                      key={s.nama}
                      className={cn("cursor-pointer", active && "[&>td]:bg-[color-mix(in_oklab,var(--accent)_10%,transparent)]")}
                      onClick={() => (i === 0 ? set("skenario", SKENARIO[0]) : setInput((x) => ({ ...x, skenario: SKENARIO[1], kondisi: KONDISI[i - 1] })))}
                      title="Klik untuk memakai skenario ini"
                    >
                      <td>{s.nama}<div className="text-[11px] text-ink-3">{s.dasar}</div></td>
                      <td className="text-right">{fmt.n(s.kg)}</td>
                      <td className="text-right">{fmt.rpc(s.nilai)}</td>
                      <td className="text-right font-medium">{fmt.rpc(s.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Tile>

          <Tile no="05 — PROYEK RIIL TERMIRIP" title="Cek skala dengan data kalibrasi RB" source="staff">
            <div className="space-y-2.5">
              {res.mirip.map((m) => (
                <div key={m.kapal} className="rounded-xl border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13.5px] font-medium">{m.kapal}</span>
                    <span className="num shrink-0 font-mono text-[11.5px] text-ink-3">{fmt.n1(m.L)} × {fmt.n1(m.B)} × {fmt.n2(m.D)}</span>
                  </div>
                  <div className="num mt-1.5 grid grid-cols-3 gap-2 text-[12px] text-ink-2">
                    <span>Bottom RB <b className="text-ink">{fmt.n(m.bottomRb)}</b></span>
                    <span>{m.hariRb ?? "–"} hr · {fmt.n(m.replatingRb)} kg</span>
                    <span className="text-right">{fmt.rpc(m.nilaiRb)}</span>
                  </div>
                </div>
              ))}
              <p className="text-[11.5px] text-ink-3">Nilai RB pembanding mencakup seluruh lingkup proyek (mesin, kemudi, pipa), bukan hanya lambung.</p>
            </div>
          </Tile>

          <Tile no="06 — BEBAN KERJA B&P" title="Luas riil × norma kerja">
            <table className="dt w-full">
              <thead><tr><th>Aktivitas</th><th className="text-right">Luas riil</th><th className="text-right">Hari-regu</th><th className="text-right">Orang-hari</th></tr></thead>
              <tbody className="num">
                {res.workload.map((w) => (
                  <tr key={w.aktivitas}><td>{w.aktivitas}<div className="text-[11px] text-ink-3">{w.norma}</div></td><td className="text-right">{fmt.n(w.luas)}</td><td className="text-right">{fmt.n1(w.hariRegu)}</td><td className="text-right">{fmt.n(w.orangHari)}</td></tr>
                ))}
                <tr className="font-semibold"><td>TOTAL</td><td /><td className="text-right">{fmt.n1(res.workloadTotal.hariRegu)}</td><td className="text-right">{fmt.n(res.workloadTotal.orangHari)}</td></tr>
              </tbody>
            </table>
            <p className="mt-2 text-[12px] text-ink-2">Indikasi B&P: <b className="num text-ink">{fmt.n1(res.workloadTotal.perRegu)}</b> hari kerja per regu dengan {input.regu} regu paralel.</p>
          </Tile>

          <Tile no="07 — KEBUTUHAN BAHAN" title="Luas riil × norma pakai">
            <table className="dt w-full">
              <thead><tr><th>Bahan</th><th className="text-right">Kuantitas</th><th>Sat</th><th>Penyedia</th></tr></thead>
              <tbody className="num">
                {res.bahan.map((b) => (
                  <tr key={b.nama}><td>{b.nama}</td><td className="text-right">{fmt.n1(b.qty)}</td><td>{b.satuan}</td><td className="text-ink-2">{b.penyedia}</td></tr>
                ))}
              </tbody>
            </table>
          </Tile>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Panel input ─────────────────────────── */
function InputPanel({ input, set, reset, res }: { input: EstimateInput; set: <K extends keyof EstimateInput>(k: K, v: EstimateInput[K]) => void; reset: () => void; res: EstimateResult }) {
  return (
    <div className="space-y-4">
      <Tile no="1 — DATA KAPAL" title="Identitas & dimensi" action={<button className="btn !p-1.5" onClick={reset} title="Reset"><RotateCcw className="h-3.5 w-3.5" /></button>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nama kapal" span>
            <input className="input input-yellow" value={input.namaKapal} onChange={(e) => set("namaKapal", e.target.value.toUpperCase())} />
          </Field>
          <Field label="Owner / perusahaan" span>
            <input className="input input-yellow" value={input.owner} onChange={(e) => set("owner", e.target.value)} placeholder="opsional" />
          </Field>
          <Field label="Jenis kapal" span hint={`Model ${res.grup}`}>
            <Select value={input.jenis} options={JENIS_KAPAL.map((j) => j.label)} onChange={(v) => set("jenis", v as EstimateInput["jenis"])} />
          </Field>
          <div className="col-span-2 grid grid-cols-3 gap-2">
            <NumField label="LOA (m)" value={input.L} onChange={(v) => set("L", v ?? 0)} step={0.1} />
            <NumField label="Lebar B (m)" value={input.B} onChange={(v) => set("B", v ?? 0)} step={0.1} />
            <NumField label="Tinggi D (m)" value={input.D} onChange={(v) => set("D", v ?? 0)} step={0.05} />
          </div>
          <Field label="Klasifikasi">
            <Select value={input.klasifikasi} options={KLASIFIKASI.map((k) => k.label)} onChange={(v) => set("klasifikasi", v as EstimateInput["klasifikasi"])} />
          </Field>
          <Field label="Kondisi kapal">
            <Select value={input.kondisi} options={[...KONDISI]} onChange={(v) => set("kondisi", v as EstimateInput["kondisi"])} />
          </Field>
          <Field label="Jenis survey">
            <Select value={input.survey} options={[...SURVEY]} onChange={(v) => set("survey", v as EstimateInput["survey"])} />
          </Field>
          <Field label="Waktu docking">
            <Select value={input.waktu} options={WAKTU.map((w) => w.label)} onChange={(v) => set("waktu", v as EstimateInput["waktu"])} />
          </Field>
        </div>
      </Tile>

      <Tile no="2 — LINGKUP LAMBUNG" title="Blasting, pengecatan & cuci">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Blasting bawah air" span>
            <Select value={input.blastBawah} options={BLASTING.map((b) => b.label)} onChange={(v) => set("blastBawah", v as EstimateInput["blastBawah"])} />
          </Field>
          <Field label="Blasting atas air (topside, bulwark, deck)" span>
            <Select value={input.blastAtas} options={BLASTING.map((b) => b.label)} onChange={(v) => set("blastAtas", v as EstimateInput["blastAtas"])} />
          </Field>
          <Field label="Cat disediakan oleh" span>
            <Segmented value={input.catOleh} options={["Owner", "Galangan"]} onChange={(v) => set("catOleh", v as "Owner" | "Galangan")} />
          </Field>
          <Toggle label="Sekrap bawah air" checked={input.sekrap} onChange={(v) => set("sekrap", v)} />
          <Toggle label="Cuci air tawar" checked={input.cuci} onChange={(v) => set("cuci", v)} />
          <Toggle label="Cat bottom" checked={input.catBottom} onChange={(v) => set("catBottom", v)} />
          <Toggle label="Cat atas air" checked={input.catAtas} onChange={(v) => set("catAtas", v)} />
          <Toggle label="Blasting & cat main deck" checked={input.deck} onChange={(v) => set("deck", v)} span />
          <NumField label="Panjang bulwark (m)" value={input.bulwarkPanjang} onChange={(v) => set("bulwarkPanjang", v)} placeholder="otomatis" />
          <NumField label="Tinggi bulwark (m)" value={input.bulwarkTinggi} onChange={(v) => set("bulwarkTinggi", v)} placeholder="median" step={0.1} />
          <Field label="Sisi bulwark" span>
            <Segmented value={String(input.bulwarkSisi)} options={["1", "2"]} labels={["Luar saja", "Luar + dalam"]} onChange={(v) => set("bulwarkSisi", Number(v) as 1 | 2)} />
          </Field>
          <Pct label="Porsi blasting bottom" value={input.porsiBlastBawah} onChange={(v) => set("porsiBlastBawah", v)} />
          <Pct label="Porsi blasting atas" value={input.porsiBlastAtas} onChange={(v) => set("porsiBlastAtas", v)} />
          <Pct label="Porsi area pengecatan" value={input.porsiCat} onChange={(v) => set("porsiCat", v)} span />
        </div>
      </Tile>

      <Tile no="3 — REPLATING & DURASI" title="Skenario & override">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Skenario replating" span>
            <Select value={input.skenario} options={[...SKENARIO]} onChange={(v) => set("skenario", v as EstimateInput["skenario"])} />
          </Field>
          {input.skenario.startsWith("Input") && <NumField label="Replating manual (kg)" value={input.replatingManual} onChange={(v) => set("replatingManual", v)} span />}
          <NumField label="Hari di dock" value={input.hariDock} onChange={(v) => set("hariDock", v)} placeholder={`otomatis (${res.volume.hariDock})`} />
          <NumField label="Hari sandar" value={input.hariSandar} onChange={(v) => set("hariSandar", v)} placeholder={`median (${res.coef.sandar})`} />
          <NumField label="Regu B&P paralel" value={input.regu} onChange={(v) => set("regu", Math.max(1, v ?? 1))} span />
        </div>
      </Tile>

      <Tile no="4 — DATA SURVEY / MAXSURF" title="Opsional — menimpa model">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dasar luasan penawaran" span>
            <Segmented value={input.basis} options={["Standar RB (disarankan)", "Geometris (luas riil)"]} labels={["Standar RB", "Geometris"]} onChange={(v) => set("basis", v as EstimateInput["basis"])} />
          </Field>
          <NumField label="Bottom terukur (m²)" value={input.surveyBottom} onChange={(v) => set("surveyBottom", v)} />
          <NumField label="Topside terukur (m²)" value={input.surveyTopside} onChange={(v) => set("surveyTopside", v)} />
          <NumField label="Deck terukur (m²)" value={input.surveyDeck} onChange={(v) => set("surveyDeck", v)} span />
        </div>
      </Tile>
    </div>
  );
}

/* ─────────────────────────── Rincian ─────────────────────────── */
function LinesTable({ res }: { res: EstimateResult }) {
  const groups = res.seksi.map((s) => ({ ...s, lines: res.lines.filter((l) => l.seksi === s.nama) }));
  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="dt w-full min-w-[860px]">
        <thead>
          <tr>
            <th className="w-8">No</th><th>Uraian pekerjaan</th><th className="text-right">Volume</th><th>Sat</th><th>Kode</th>
            <th className="text-right">Acuan / sat</th><th className="text-right">Min / sat</th><th className="text-right">Jumlah acuan</th><th className="text-right">Jumlah minimum</th>
          </tr>
        </thead>
        <tbody className="num">
          {groups.map((g) => (
            <SeksiRows key={g.nama} g={g} />
          ))}
          <tr className="text-[14px] font-semibold [&>td]:border-t-2 [&>td]:border-line-2">
            <td /><td>TOTAL PENAWARAN</td><td /><td /><td /><td /><td />
            <td className="text-right">{fmt.rp(res.total.acuan)}</td>
            <td className="text-right">{fmt.rp(res.total.minimum)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function SeksiRows({ g }: { g: EstimateResult["seksi"][number] & { lines: EstimateResult["lines"] } }) {
  if (!g.lines.length && g.nama.startsWith("IV")) return null;
  return (
    <>
      <tr>
        <td colSpan={9} className="!bg-surface-2 !py-2 text-[12px] font-semibold tracking-wide text-ink-2">
          {g.nama.toUpperCase()}
          <span className="float-right font-mono">{fmt.rp(g.acuan)}</span>
        </td>
      </tr>
      {g.lines.map((l) => (
        <tr key={g.nama + l.no} className={cn(!l.volume && "text-ink-3")}>
          <td className="text-ink-3">{l.no}</td>
          <td className="font-sans">
            {l.uraian}
            {l.peringatan && (
              <div className={cn("mt-0.5 flex items-center gap-1 text-[11px]", l.missing || l.peringatan.startsWith("Acuan") ? "text-bad" : "text-ink-3")}>
                {(l.missing || l.peringatan.startsWith("Acuan")) && <AlertTriangle className="h-3 w-3" />}
                {l.peringatan}
                {l.medianRb !== null && <span className="text-ink-3"> · median RB {fmt.rp(l.medianRb)}</span>}
              </div>
            )}
          </td>
          <td className="text-right">{l.volume ? fmt.n1(l.volume) : "–"}</td>
          <td>{l.satuan}</td>
          <td className="font-mono text-[11.5px] text-ink-2">{l.kode || "–"}</td>
          <td className="text-right">{l.acuan ? fmt.n(l.acuan) : "–"}</td>
          <td className="text-right text-ink-2">{l.minimum ? fmt.n(l.minimum) : "–"}</td>
          <td className="text-right font-medium">{l.jumlahAcuan ? fmt.n(l.jumlahAcuan) : "–"}</td>
          <td className="text-right text-ink-2">{l.jumlahMinimum ? fmt.n(l.jumlahMinimum) : "–"}</td>
        </tr>
      ))}
    </>
  );
}

function ExtraPicker({ published, extra, onChange }: { published: PublishedPrice[]; extra: EstimateInput["extra"]; onChange: (e: EstimateInput["extra"]) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ql = q.toLowerCase();
  const results = useMemo(
    () => (ql ? published.filter((p) => `${p.kode} ${p.pekerjaan} ${p.spesifikasi} ${p.kategori}`.toLowerCase().includes(ql)).slice(0, 8) : []),
    [ql, published],
  );
  return (
    <div className="no-print mt-4 rounded-2xl border border-dashed border-line-2 p-4">
      <div className="mb-2 text-[12.5px] font-medium">IV. Tambah pekerjaan lain dari repair list</div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <input
          className="input input-yellow pl-9"
          placeholder="Cari kode / pekerjaan… mis. propeller, valve, PP-"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {open && results.length > 0 && (
          <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-line-2 bg-surface p-1 shadow-2xl scroll-thin">
            {results.map((p) => (
              <li key={p.kode}>
                <button
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] hover:bg-surface-3"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { onChange([...extra, { kode: p.kode, volume: 1 }]); setQ(""); setOpen(false); }}
                >
                  <span className="font-mono text-[11.5px] text-ink-3">{p.kode}</span>
                  <span className="min-w-0 flex-1 truncate">{p.pekerjaan}{p.spesifikasi && <span className="text-ink-3"> — {p.spesifikasi}</span>}</span>
                  <span className="num shrink-0 text-ink-2">{fmt.rp(p.acuan)}/{p.satuan}</span>
                  <Plus className="h-4 w-4 text-accent-fg" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {extra.length > 0 && (
        <ul className="mt-3 space-y-2">
          {extra.map((e, i) => (
            <li key={i} className="flex items-center gap-2 text-[13px]">
              <span className="w-20 shrink-0 font-mono text-[11.5px] text-ink-3">{e.kode}</span>
              <span className="min-w-0 flex-1 truncate">{published.find((p) => p.kode === e.kode)?.pekerjaan ?? e.kode}</span>
              <input
                type="number" min={0} step={0.5} value={e.volume}
                onChange={(ev) => onChange(extra.map((x, j) => (j === i ? { ...x, volume: Number(ev.target.value) || 0 } : x)))}
                className="input input-yellow num !w-24 !py-1 text-right" aria-label="Volume"
              />
              <button className="btn !p-1.5" onClick={() => onChange(extra.filter((_, j) => j !== i))} aria-label="Hapus"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ─────────────────────────── Aksi ─────────────────────────── */
function Actions({ res, input, hppTotal }: { res: EstimateResult; input: EstimateInput; hppTotal: number | null }) {
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await saveEstimate({
        kapal: input.namaKapal || "KAPAL BARU", owner: input.owner, jenis: input.jenis, L: input.L, B: input.B, D: input.D,
        bottom: +res.luas.bottom.pakai.toFixed(2), topside: +res.luas.topside.pakai.toFixed(2), hari: res.volume.hariDock, replating: res.volume.replating,
        acuan: res.total.acuan, minimum: res.total.minimum, hpp: hppTotal,
      });
      if (!r.ok) toast.error(r.message);
      else if (r.demo) toast.warning(r.message);
      else toast.success(r.message);
    });
  const csv = () => {
    const rows = [["Seksi", "No", "Uraian", "Volume", "Satuan", "Kode", "Acuan/sat", "Min/sat", "Jumlah acuan", "Jumlah minimum"], ...res.lines.map((l) => [l.seksi, l.no, l.uraian, l.volume.toFixed(2), l.satuan, l.kode, l.acuan, l.minimum, Math.round(l.jumlahAcuan), Math.round(l.jumlahMinimum)])];
    const blob = new Blob(["\ufeff" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `RB-${(input.namaKapal || "kapal").replace(/\W+/g, "_")}.csv`;
    a.click();
  };
  const copy = async () => {
    const t = `${res.judul}\nTotal acuan: ${fmt.rp(res.total.acuan)} (min ${fmt.rp(res.total.minimum)}), belum PPN\nBottom ${fmt.n(res.luas.bottom.pakai)} m² · Topside ${fmt.n(res.luas.topside.pakai)} m² · ${res.volume.hariDock} hari dock\n` +
      res.seksi.map((s) => `${s.nama}: ${fmt.rp(s.acuan)}`).join("\n");
    await navigator.clipboard.writeText(t);
    toast.success("Ringkasan disalin");
  };
  return (
    <div className="no-print mt-4 space-y-2">
      <button className="btn btn-primary w-full" onClick={save} disabled={pending}><Save className="h-4 w-4" />{pending ? "Menyimpan…" : "Simpan ke arsip estimasi"}</button>
      <div className="grid grid-cols-3 gap-2">
        <button className="btn !px-2 !text-[12.5px]" onClick={() => window.print()}><Printer className="h-4 w-4" />Cetak</button>
        <button className="btn !px-2 !text-[12.5px]" onClick={csv}><Download className="h-4 w-4" />CSV</button>
        <button className="btn !px-2 !text-[12.5px]" onClick={copy}><Copy className="h-4 w-4" />Salin</button>
      </div>
    </div>
  );
}

function RequestApproval({ res, input, tawar }: { res: EstimateResult; input: EstimateInput; tawar: number }) {
  const [open, setOpen] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const r = await requestApproval({ kapal: input.namaKapal || "KAPAL BARU", owner: input.owner, jenis: input.jenis, acuan: res.total.acuan, minimum: res.total.minimum, diajukan: Math.round(tawar), alasan });
      if (!r.ok) toast.error(r.message);
      else { toast.success(r.message); setOpen(false); setAlasan(""); }
    });
  return (
    <div className="no-print mt-3 rounded-2xl border border-[color-mix(in_oklab,var(--warn)_45%,transparent)] p-3">
      {!open ? (
        <button className="btn w-full !text-[12.5px]" onClick={() => setOpen(true)}>Ajukan persetujuan ke Lead Marketing</button>
      ) : (
        <div className="space-y-2">
          <textarea className="input min-h-20 !text-[13px]" placeholder="Alasan harga di bawah minimum (pembanding galangan, client repeat, dsb.)" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn flex-1" onClick={() => setOpen(false)}>Batal</button>
            <button className="btn btn-primary flex-1" onClick={send} disabled={pending}>{pending ? "Mengirim…" : "Kirim pengajuan"}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Visual kapal ─────────────────────────── */
function ShipDiagram({ input, res }: { input: EstimateInput; res: EstimateResult }) {
  const W = 640;
  const tug = res.grup === "TUG";
  const scale = (W - 120) / Math.max(1, input.L);
  const len = input.L * scale;
  const depth = Math.max(26, Math.min(110, input.D * scale * (tug ? 2.2 : 3.2)));
  const draft = depth * (tug ? 0.62 : 0.55);
  const bwH = res.luas.bulwark.pakai > 0 ? 10 : 0;
  const x0 = 60;
  const yDeck = 34 + bwH;
  const yKeel = yDeck + depth;
  const yWl = yKeel - draft;
  const bow = tug ? len * 0.16 : len * 0.07;
  const stern = tug ? len * 0.08 : len * 0.06;
  const hull = `M${x0},${yDeck} L${x0 + len},${yDeck} C${x0 + len - bow * 0.15},${yKeel - depth * 0.35} ${x0 + len - bow * 0.6},${yKeel} ${x0 + len - bow},${yKeel} L${x0 + stern},${yKeel} C${x0 + stern * 0.3},${yKeel} ${x0},${yKeel - depth * 0.4} ${x0},${yDeck} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${yKeel + 40}`} className="w-full" role="img" aria-label="Profil kapal dan area pekerjaan">
      <defs>
        <clipPath id="hull"><path d={hull} /></clipPath>
        <pattern id="water" width="16" height="6" patternUnits="userSpaceOnUse"><path d="M0 3 Q4 0 8 3 T16 3" fill="none" stroke="var(--s1)" strokeOpacity="0.35" /></pattern>
      </defs>
      <rect x={0} y={yWl} width={W} height={yKeel + 40 - yWl} fill="url(#water)" />
      <g clipPath="url(#hull)">
        <motion.rect initial={false} animate={{ y: yWl, height: yKeel - yWl + 2 }} x={0} width={W} fill="var(--s1)" fillOpacity={0.85} />
        <motion.rect initial={false} animate={{ y: yDeck, height: yWl - yDeck }} x={0} width={W} fill="var(--s2)" fillOpacity={0.8} />
      </g>
      <path d={hull} fill="none" stroke="var(--ink-2)" strokeWidth={1.5} />
      {bwH > 0 && <rect x={x0 + 4} y={yDeck - bwH} width={len - 8} height={bwH} fill="var(--s3)" fillOpacity={0.85} rx={2} />}
      {tug && (
        <g fill="var(--surface-3)" stroke="var(--ink-3)">
          <rect x={x0 + len * 0.42} y={yDeck - bwH - 30} width={len * 0.26} height={30} rx={4} />
          <rect x={x0 + len * 0.48} y={yDeck - bwH - 46} width={len * 0.13} height={16} rx={3} />
        </g>
      )}
      {input.deck && <rect x={x0 + 6} y={yDeck - 3} width={len - 12} height={3} fill="var(--s4)" />}
      <line x1={0} x2={W} y1={yWl} y2={yWl} stroke="var(--s1)" strokeDasharray="4 4" />
      <text x={W - 6} y={yWl - 4} textAnchor="end" fontSize={10} fill="var(--ink-3)">garis air</text>
      {/* dimensi */}
      <g fontSize={11} fill="var(--ink-2)" className="num">
        <line x1={x0} x2={x0 + len} y1={yKeel + 18} y2={yKeel + 18} stroke="var(--ink-3)" markerStart="url(#a)" />
        <text x={x0 + len / 2} y={yKeel + 32} textAnchor="middle">LOA {fmt.n1(input.L)} m</text>
        <line x1={x0 - 18} x2={x0 - 18} y1={yDeck} y2={yKeel} stroke="var(--ink-3)" />
        <text x={x0 - 24} y={(yDeck + yKeel) / 2} textAnchor="end" dominantBaseline="middle">D {fmt.n2(input.D)}</text>
      </g>
      <g fontSize={11} fontWeight={600}>
        <text x={x0 + len * 0.3} y={(yWl + yKeel) / 2 + 4} fill="#fff">Bottom {fmt.n(res.luas.bottom.pakai)} m²</text>
        <text x={x0 + len * 0.08} y={(yDeck + yWl) / 2 + 4} fill="#fff">Topside {fmt.n(res.luas.topside.pakai)} m²</text>
        {bwH > 0 && <text x={x0 + len - 8} y={yDeck - bwH - 4} textAnchor="end" fill="var(--ink-2)">Bulwark {fmt.n(res.luas.bulwark.pakai)} m²</text>}
      </g>
    </svg>
  );
}

/* ─────────────────────────── Komponen kecil ─────────────────────────── */
function AnimatedRp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const ctl = animate(prev.current, value, {
      duration: 0.5,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => { if (ref.current) ref.current.textContent = fmt.rp(v); },
    });
    prev.current = value;
    return () => ctl.stop();
  }, [value]);
  return <span ref={ref}>{fmt.rp(value)}</span>;
}

function MiniKV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-[color-mix(in_oklab,var(--surface-2)_60%,transparent)] px-3 py-2">
      <div className="text-[11px] text-ink-3">{k}</div>
      <div className={cn("num truncate font-medium", mono && "font-mono text-[12px]")}>{v}</div>
    </div>
  );
}

function Vol({ k, v, u, d, dec }: { k: string; v: number; u: string; d: string; dec?: boolean }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="text-[11.5px] text-ink-3">{k}</div>
      <div className="num mt-0.5 text-[20px] font-semibold leading-tight">{dec ? fmt.n1(v) : fmt.n(v)} <span className="text-[12px] font-normal text-ink-3">{u}</span></div>
      <div className="mt-0.5 truncate text-[11px] text-ink-3" title={d}>{d}</div>
    </div>
  );
}

function AreaRow({ label, a, b, g, r, c }: { label: string; a: number; b?: number; g?: number; r: string; c?: string }) {
  return (
    <tr>
      <td className="font-sans"><span className="inline-flex items-center gap-2">{c && <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />}{label}</span></td>
      <td className="text-right font-semibold">{fmt.n(a)}</td>
      <td className="text-right text-ink-2">{b !== undefined ? fmt.n(b) : ""}</td>
      <td className="text-right text-ink-2">{g !== undefined ? fmt.n(g) : ""}</td>
      <td className="text-right text-[12px] text-ink-3">{r}</td>
    </tr>
  );
}

function Field({ label, children, span, hint }: { label: string; children: React.ReactNode; span?: boolean; hint?: string }) {
  return (
    <label className={cn("block", span && "col-span-2")}>
      <span className="mb-1 flex items-center justify-between text-[11.5px] font-medium text-ink-2">
        {label}
        {hint && <span className="font-mono text-[10px] text-ink-3">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function NumField({ label, value, onChange, step = 1, placeholder, span }: { label: string; value: number | null; onChange: (v: number | null) => void; step?: number; placeholder?: string; span?: boolean }) {
  const [text, setText] = useState(value === null || value === undefined ? "" : String(value));
  useEffect(() => {
    const cur = text === "" ? null : Number(text.replace(",", "."));
    if (cur !== value) setText(value === null || value === undefined ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Field label={label} span={span}>
      <input
        inputMode="decimal"
        className="input input-yellow num"
        value={text}
        placeholder={placeholder}
        step={step}
        onChange={(e) => {
          const t = e.target.value;
          setText(t);
          if (t.trim() === "") onChange(null);
          else {
            const n = Number(t.replace(",", "."));
            if (Number.isFinite(n)) onChange(n);
          }
        }}
      />
    </Field>
  );
}

function Select({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <select className="input input-yellow appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-8" value={value} onChange={(e) => onChange(e.target.value)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238a93a3' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function Segmented({ value, options, labels, onChange }: { value: string; options: string[]; labels?: string[]; onChange: (v: string) => void }) {
  return (
    <div className="grid rounded-xl border border-line-2 bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o, i) => (
        <button key={o} type="button" onClick={() => onChange(o)} className={cn("relative rounded-lg px-2 py-1.5 text-[12.5px] transition", value === o ? "text-accent-ink" : "text-ink-2 hover:text-ink")}>
          {value === o && <motion.span layoutId={`seg-${options.join()}`} className="absolute inset-0 rounded-lg bg-accent" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative">{labels?.[i] ?? o}</span>
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, checked, onChange, span }: { label: string; checked: boolean; onChange: (v: boolean) => void; span?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cn("flex items-center justify-between gap-2 rounded-xl border border-line-2 bg-surface-2 px-3 py-2 text-left text-[12.5px]", span && "col-span-2")}>
      <span className={checked ? "text-ink" : "text-ink-3"}>{label}</span>
      <span className={cn("relative h-5 w-9 shrink-0 rounded-full transition", checked ? "bg-accent" : "bg-surface-3")}>
        <motion.span className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow" animate={{ left: checked ? 18 : 2 }} transition={{ type: "spring", stiffness: 600, damping: 35 }} />
      </span>
    </button>
  );
}

function Pct({ label, value, onChange, span }: { label: string; value: number; onChange: (v: number) => void; span?: boolean }) {
  return (
    <label className={cn("block", span && "col-span-2")}>
      <span className="mb-1 flex justify-between text-[11.5px] font-medium text-ink-2">{label}<span className="num font-mono text-ink">{Math.round(value * 100)}%</span></span>
      <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full accent-[var(--accent)]" />
    </label>
  );
}

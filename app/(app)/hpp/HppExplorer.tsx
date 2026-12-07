"use client";
import { useMemo, useState, useTransition } from "react";
import { Icon } from "@/components/icons/Icon";
import { Chip, Delta, HullStack, LadderLegend, Plate, PriceLadder, StatusChip, groupOf } from "@/components/ui/kit";
import { Chips, FilterBar, VirtualTable, type Column } from "@/components/ui/VirtualTable";
import { loadJobDetail } from "@/app/actions";
import { fmt } from "@/lib/format";
import type { DetailLine, JobRow } from "@/lib/hpp/model";

type Det = { job: JobRow | null; base: JobRow | null; lines: DetailLine[] };

export function HppExplorer({ jobs }: { jobs: JobRow[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("ALL");
  const [flag, setFlag] = useState<"ALL" | "TINJAU" | "BERUBAH">("ALL");
  const [open, setOpen] = useState<JobRow | null>(null);
  const [det, setDet] = useState<Det | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  const cats = useMemo(() => {
    const m = new Map<string, number>();
    jobs.forEach((j) => m.set(j.kategori, (m.get(j.kategori) ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [jobs]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return jobs.filter(
      (j) =>
        (cat === "ALL" || j.kategori === cat) &&
        (flag === "ALL" || (flag === "TINJAU" ? /^TINJAU/i.test(j.status) : Math.abs(j.hppDelta ?? 0) > 0.0005)) &&
        (!t || `${j.kode} ${j.pekerjaan} ${j.spesifikasi} ${j.kategori}`.toLowerCase().includes(t)),
    );
  }, [jobs, q, cat, flag]);

  const nReview = jobs.filter((j) => /^TINJAU/i.test(j.status)).length;
  const nChanged = jobs.filter((j) => Math.abs(j.hppDelta ?? 0) > 0.0005).length;

  const pick = (j: JobRow) => {
    setOpen(j);
    setDet(null);
    setErr("");
    start(async () => {
      const r = await loadJobDetail(j.kode);
      if (r.ok) setDet({ job: r.job, base: r.base, lines: r.lines });
      else setErr(r.message);
    });
  };

  const cols: Column<JobRow>[] = [
    { key: "kode", header: "Kode", width: "92px", render: (j) => <span className="mono text-[12px] text-ink-2">{j.kode}</span>, sort: (j) => j.kode },
    {
      key: "p", header: "Pekerjaan", width: "minmax(240px,2.2fr)", sort: (j) => j.pekerjaan,
      render: (j) => (
        <div className="min-w-0">
          <div className="truncate font-medium">{j.pekerjaan}</div>
          <div className="truncate text-[11.5px] text-ink-3">{j.kategori}{j.spesifikasi ? ` · ${j.spesifikasi}` : ""}</div>
        </div>
      ),
    },
    { key: "s", header: "Sat.", width: "54px", render: (j) => <span className="text-ink-3">{j.satuan}</span> },
    { key: "hpp", header: "HPP", width: "104px", align: "right", sort: (j) => j.hpp, render: (j) => <span className="mono">{fmt.n(j.hpp)}</span> },
    { key: "min", header: "Minimum", width: "104px", align: "right", sort: (j) => j.minimum, render: (j) => <span className="mono">{fmt.n(j.minimum)}</span> },
    { key: "acu", header: "Acuan", width: "108px", align: "right", sort: (j) => j.acuan, render: (j) => <b className="mono">{fmt.n(j.acuan)}</b> },
    {
      key: "lad", header: "Tangga harga", width: "184px",
      render: (j) => <PriceLadder hpp={j.hpp} min={j.minimum} buka={j.buka} acuan={j.acuan} capLo={j.bersaing} capHi={j.batasAtas} rb={j.rb} />,
    },
    { key: "d", header: "Δ vs baseline", width: "92px", align: "right", sort: (j) => j.hppDelta, render: (j) => <Delta v={j.hppDelta} /> },
    { key: "st", header: "Status", width: "250px", render: (j) => <StatusChip status={j.status} /> },
  ];

  return (
    <>
      <FilterBar>
        <div className="relative">
          <Icon name="search" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kode, pekerjaan, spesifikasi…" className="input w-72 pl-8" aria-label="Cari pekerjaan" />
        </div>
        <Chips value={flag} onChange={setFlag} options={[{ v: "ALL", label: "Semua", n: jobs.length }, { v: "TINJAU", label: "Perlu tinjau", n: nReview }, { v: "BERUBAH", label: "Bergeser vs baseline", n: nChanged }]} />
      </FilterBar>
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Chips value={cat} onChange={setCat} options={[{ v: "ALL", label: "Semua kategori" }, ...cats.map(([c, n]) => ({ v: c, label: c, n }))]} />
      </div>
      <div className="mb-2"><LadderLegend /></div>
      <VirtualTable rows={rows} columns={cols} rowKey={(j) => j.kode} onRowClick={pick} height={640} rowHeight={56} minWidth={1180} initialSort={{ key: "kode", dir: "asc" }} empty="Tidak ada pekerjaan yang cocok dengan filter." />
      <p className="mt-2 text-[12px] text-ink-3">{fmt.n(rows.length)} dari {fmt.n(jobs.length)} pekerjaan · semua harga belum PPN</p>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Rincian ${open.kode}`}>
          <button className="absolute inset-0 bg-ink/40" onClick={() => setOpen(null)} aria-label="Tutup" />
          <aside className="rise relative flex h-full w-full max-w-[640px] flex-col border-l border-rule-2 bg-paper shadow-2xl">
            <header className="flex items-start gap-3 border-b border-rule-2 bg-plate px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="mono text-[10.5px] uppercase tracking-[0.16em] text-accent">{open.kode} · {open.kategori}</div>
                <h2 className="display mt-1 text-[30px] uppercase leading-none">{open.pekerjaan}</h2>
                {open.spesifikasi && <p className="mt-1 text-[12.5px] text-ink-2">{open.spesifikasi} · per {open.satuan}</p>}
              </div>
              <button className="btn btn-sm btn-icon" onClick={() => setOpen(null)} aria-label="Tutup"><Icon name="close" size={16} /></button>
            </header>
            <div className="scroll-thin flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-px border border-rule-2 bg-rule-2 sm:grid-cols-4">
                {[["HPP", open.hpp], ["Minimum", open.minimum], ["Harga buka", open.buka], ["Acuan", open.acuan]].map(([k, v]) => (
                  <div key={k as string} className="bg-plate p-3">
                    <div className="mono text-[9.5px] uppercase tracking-[0.14em] text-ink-3">{k}</div>
                    <div className="display num mt-1 text-[26px]">{fmt.n(v as number | null)}</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <StatusChip status={open.status} />
                {open.keyakinan && <Chip>keyakinan {open.keyakinan}</Chip>}
                {open.rb ? <Chip tone="info">median pasar {fmt.n(open.rb)} · {open.nRb} data</Chip> : null}
                {open.hppDelta !== null && Math.abs(open.hppDelta) > 0.0005 && (
                  <span className="inline-flex items-center gap-1.5 text-ink-2">HPP vs baseline Kalkulator <Delta v={open.hppDelta} /> <span className="mono text-ink-3">({fmt.n(open.hppBase)} → {fmt.n(open.hpp)})</span></span>
                )}
              </div>
              <PriceLadder hpp={open.hpp} min={open.minimum} buka={open.buka} acuan={open.acuan} capLo={open.bersaing} capHi={open.batasAtas} rb={open.rb} width={560} height={34} className="w-full" />
              {err && <div className="chip" data-tone="bad">{err}</div>}
              {pending && !det && <div className="skeleton h-48" />}
              {det && <Breakdown lines={det.lines} total={open.hpp} />}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function Breakdown({ lines, total }: { lines: DetailLine[]; total: number | null }) {
  const groups = useMemo(() => {
    const m = new Map<string, number>();
    lines.forEach((l) => l.biaya && m.set(l.kelompok, (m.get(l.kelompok) ?? 0) + l.biaya));
    return [...m].map(([label, value]) => ({ label, value }));
  }, [lines]);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  if (!lines.length) return <p className="text-[13px] text-ink-3">Rincian komponen tidak tersedia untuk pekerjaan ini.</p>;
  const ordered = [...groups].sort((a, b) => groupOf(a.label).order - groupOf(b.label).order);
  return (
    <>
      <Plate no="Komposisi" title="Penampang biaya HPP"><HullStack parts={groups} total={total ?? undefined} /></Plate>
      <Plate no="Komponen" title="Rincian & rumus" bodyClassName="p-0">
        {ordered.map((g) => {
          const items = lines.filter((l) => l.kelompok === g.label && l.biaya);
          const isOpen = openGroup === g.label;
          return (
            <div key={g.label} className="border-b border-rule last:border-0">
              <button className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-plate-2" onClick={() => setOpenGroup(isOpen ? null : g.label)} aria-expanded={isOpen}>
                <i className="h-2.5 w-2.5" style={{ background: groupOf(g.label).color }} />
                <Icon name={groupOf(g.label).icon} size={16} className="text-ink-3" />
                <span className="flex-1 text-[13px] font-medium">{g.label}</span>
                <span className="mono num text-[12.5px]">{fmt.n(g.value)}</span>
                <Icon name={isOpen ? "chevron-up" : "chevron-down"} size={14} className="text-ink-3" />
              </button>
              {isOpen && (
                <table className="tbl">
                  <tbody>
                    {items.map((l, i) => (
                      <tr key={i}>
                        <td className="w-[46%]">
                          <div className="font-medium">{l.komponen}</div>
                          {l.penjelasan && <div className="text-[11.5px] text-ink-3">{l.penjelasan}</div>}
                        </td>
                        <td className="mono num text-right">{fmt.n(l.biaya)}</td>
                        <td className="mono max-w-[200px] truncate text-[11px] text-ink-3" title={`${l.lokasi} ${l.rumus}`}>{l.lokasi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </Plate>
    </>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { ArrowUpRight, Calculator, Clock3, ShieldCheck, Sparkles } from "lucide-react";
import { getJobData, getMaterialData, getScoringData, getStaffData, getStaffMaterial, getStaffPeriods } from "@/lib/data";
import { categoryRises, materialStats, monthlyChanges, projectMonthly, scoringSummary, yearly } from "@/lib/insights";
import { flags, yardShips, type Flags } from "@/lib/views";
import { fmt } from "@/lib/format";
import { getPanelData } from "@/lib/panel";
import type { Viewer } from "@/lib/rbac";
import { Delta, DemoBanner, LevelBadge, Meter, StatusPill, Tile } from "@/components/ui/primitives";
import { AreaTrend, GroupedBars } from "@/components/charts/Charts";
import { IntegrationMap } from "@/components/IntegrationMap";
import { YardMap } from "@/components/YardMap";
import { Guard, PageSkeleton } from "@/components/Guard";

export default function Beranda() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="beranda.lihat">
        {(v) => (
          <>
            <Content f={flags(v)} email={v.email} />
            <div className="mt-4">
              <Suspense fallback={<div className="skeleton h-32" />}>
                <ApprovalStrip viewer={v} />
              </Suspense>
            </div>
          </>
        )}
      </Guard>
    </Suspense>
  );
}

async function Content({ f, email }: { f: Flags; email: string }) {
  "use cache";
  cacheLife("sheet");
  cacheTag("hpp", "staff", "accurate", "scoring");

  const [staff, staffMat, staffPer, sc] = await Promise.all([getStaffData(), f.beli ? null : getStaffMaterial(), getStaffPeriods(), getScoringData()]);
  const mat = f.beli ? await getMaterialData() : null;
  const job = f.hpp ? await getJobData() : null;
  const materials = mat?.materials ?? staffMat!.materials;
  const ms = materialStats(materials);
  const period = staffPer.periods.find((p) => /BERLAKU/i.test(p.status)) ?? staffPer.periods[staffPer.periods.length - 1];
  const ships = yardShips(sc.projects, sc.today, f.klien);
  const archive = f.arsipSemua ? staff.archive : staff.archive.filter((a) => a.oleh.toLowerCase().startsWith(email.split("@")[0].toLowerCase()));
  const ss = f.klien ? scoringSummary(sc.clients, sc.projects, sc.pipeline) : null;
  const trend = f.klien ? projectMonthly(sc.projects, 36) : [];
  const years = f.klien ? yearly(sc.projects) : [];
  const urgent = f.pipeline ? sc.pipeline.filter((p) => p.sisaHari >= -365).slice(0, 5) : [];
  const categories = new Set(staff.published.map((p) => p.kategori)).size;
  const modes = [staff.status, sc.status, ...(mat ? [mat.status] : []), ...(job ? [job.status] : [])];

  return (
    <>
      <DemoBanner modes={modes} />
      <div className="mb-5 mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <div className="block-no">Yard OS · {fmt.date(sc.today)}</div>
          <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.025em] sm:text-[38px]">Beranda</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/estimasi" className="btn btn-primary"><Calculator className="h-4 w-4" />Estimasi baru</Link>
        </div>
      </div>

      {/* ── BLOK 01: peta galangan + panel kanan ── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Tile glow className="relative h-[440px] overflow-hidden !p-0 xl:col-span-8">
          <YardMap ships={ships} />
          <div className="pointer-events-none absolute right-4 top-4 hidden gap-2 sm:flex">
            <span className="chip bg-[var(--surface-glass)] backdrop-blur"><span className="h-2 w-2 rounded-full bg-[rgb(var(--glow))]" />{ships.filter((s) => s.status === "dock").length} di dock</span>
            <span className="chip bg-[var(--surface-glass)] backdrop-blur">{ships.filter((s) => s.status === "sandar").length} sandar</span>
          </div>
          <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
            <div className="rounded-2xl bg-[var(--surface-glass)] px-4 py-3 backdrop-blur-xl">
              <div className="block-no">BLOK 01 · PETA GALANGAN</div>
              <div className="text-[15px] font-semibold">Kapal yang sedang dikerjakan</div>
            </div>
            {!ships.length && <div className="rounded-2xl bg-[var(--surface-glass)] px-4 py-3 text-[12.5px] text-ink-2 backdrop-blur-xl">Tidak ada kapal di dock (data DATA PROJECT).</div>}
          </div>
        </Tile>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
          <Link href="/estimasi" className="tile tile-accent group flex flex-col justify-between p-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-[10.5px] tracking-[0.14em] opacity-70">LANGKAH 1 → 2 → 3</div>
                <div className="mt-1 text-[22px] font-semibold leading-tight tracking-tight">Estimasi volume &amp; workload</div>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--accent-ink)] text-[var(--accent)] transition group-hover:rotate-45"><ArrowUpRight className="h-5 w-5" /></span>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed opacity-80">Isi LOA, B, D. Luasan, hari dock, zinc, air & limbah dihitung model W3, lalu dikali harga terbit menjadi rincian RB.</p>
          </Link>
          <div className="tile tile-ink p-5">
            <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.14em] opacity-60"><Sparkles className="h-3.5 w-3.5" />PERIODE HARGA TERBIT</div>
            <div className="mt-2 font-mono text-[20px] font-semibold">{period?.id ?? "—"}</div>
            <div className="mt-1 text-[12.5px] opacity-70">Berlaku {fmt.date(period?.mulai)} {period?.disetujui ? `· disetujui ${period.disetujui}` : ""}</div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
              <div className="rounded-xl bg-white/10 p-2.5"><div className="opacity-60">Pekerjaan</div><div className="num text-[17px] font-semibold">{fmt.n(staff.published.length)}</div></div>
              <div className="rounded-xl bg-white/10 p-2.5"><div className="opacity-60">Kategori</div><div className="num text-[17px] font-semibold">{categories}</div></div>
            </div>
          </div>
        </div>
      </div>

      {/* ── KPI ── */}
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi href="/harga-jasa" label="Pekerjaan di daftar harga" value={fmt.n(staff.published.length)} sub={`${categories} kategori · minimum & acuan`} color="var(--c-staff)" />
        <Kpi href="/material" label={f.beli ? "Material terpantau (beli)" : "Material (harga jual)"} value={fmt.n(ms.total)} sub={`${fmt.n(ms.segar)} harga segar ≤ 90 hari`} color="var(--c-accurate)" />
        <Kpi href="/material" label="Material naik · 30 hari" value={fmt.n(ms.naik.length)} sub={<>turun {ms.turun.length} · median <Delta v={ms.medianNaik} /></>} color="var(--c-accurate)" />
        {ss ? (
          <Kpi href="/pipeline" label="Pipeline ≤ 90 hari" value={`${ss.due90.length + ss.lewat.length} kapal`} sub={`potensi ${fmt.rpc(ss.potensi90)}`} color="var(--c-scoring)" />
        ) : (
          <Kpi href="/arsip" label="Estimasi saya" value={fmt.n(archive.length)} sub={archive[0] ? `terakhir ${archive[0].kapal}` : "belum ada"} color="var(--c-staff)" />
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Tile className={f.pipeline ? "lg:col-span-5" : "lg:col-span-7"} no="BLOK 02 · RADAR HARGA" title={f.beli ? "Perubahan harga beli terbesar · 30 hari" : "Perubahan harga jual material · 30 hari"} source={f.beli ? "accurate" : "staff"} action={<Link href="/material" className="arrow-btn" aria-label="Material"><ArrowUpRight className="h-4 w-4" /></Link>}>
          <ul className="divide-y divide-line">
            {[...ms.naik.slice(0, 4), ...ms.turun.slice(0, 3)].map((m) => (
              <li key={m.key} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{m.nama}</div>
                  <div className="truncate text-[11.5px] text-ink-3">{f.beli ? `${m.vendor} · ` : ""}{m.kategori} · {fmt.dateShort(m.tgl)}</div>
                </div>
                <div className="text-right">
                  <div className="num text-[13px]">{fmt.rp(m.harga)}</div>
                  <Delta v={m.perubahan} className="text-[12px]" />
                </div>
              </li>
            ))}
            {!ms.naik.length && !ms.turun.length && <li className="py-6 text-center text-[13px] text-ink-3">Tidak ada perubahan harga 30 hari terakhir.</li>}
          </ul>
        </Tile>

        {f.pipeline ? (
          <Tile className="lg:col-span-7" no="BLOK 03 · PIPELINE DOCKING" title="Kapal paling mendesak untuk ditawari" source="scoring" action={<Link href="/pipeline" className="arrow-btn" aria-label="Pipeline"><ArrowUpRight className="h-4 w-4" /></Link>}>
            <div className="overflow-x-auto scroll-thin">
              <table className="dt w-full min-w-[560px]">
                <thead><tr><th>Kapal</th><th>Client</th><th className="text-right">Sisa</th><th className="text-right">Nilai terakhir</th><th /></tr></thead>
                <tbody>
                  {urgent.map((p) => (
                    <tr key={p.kodeKapal}>
                      <td className="font-medium">{p.kapal}<div className="text-[11px] text-ink-3">{p.jenis} · {fmt.date(p.prediksi)}</div></td>
                      <td>{f.klien ? <Link href={`/klien/${p.slug}`} className="hover:underline">{p.client}</Link> : p.client}<div className="mt-0.5"><LevelBadge level={p.level} /></div></td>
                      <td className="num whitespace-nowrap text-right"><StatusPill tone={p.sisaHari < 0 ? "bad" : p.sisaHari <= 90 ? "warn" : "info"}>{p.sisaHari} hr</StatusPill></td>
                      <td className="num text-right">{fmt.rpc(p.nilaiTerakhir)}</td>
                      <td className="text-right"><Link href={`/estimasi?kapal=${encodeURIComponent(p.kapal)}&owner=${encodeURIComponent(p.client)}&jenis=${encodeURIComponent(p.jenis)}`} className="btn !px-3 !py-1 !text-[12px]">Estimasi</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Tile>
        ) : (
          <Tile className="lg:col-span-5" no="BLOK 03 · ARSIP" title="Estimasi terakhir saya" action={<Link href="/arsip" className="arrow-btn" aria-label="Arsip"><ArrowUpRight className="h-4 w-4" /></Link>}>
            <ul className="divide-y divide-line">
              {archive.slice(0, 6).map((a, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5 text-[13px]">
                  <Clock3 className="h-4 w-4 shrink-0 text-ink-3" />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{a.kapal}</div><div className="text-[11.5px] text-ink-3">{a.jenis} · {fmt.date(a.waktu)}</div></div>
                  <div className="num text-right">{fmt.rpc(a.acuan)}</div>
                </li>
              ))}
              {!archive.length && <li className="py-8 text-center text-[13px] text-ink-3">Belum ada estimasi tersimpan atas nama Anda.</li>}
            </ul>
          </Tile>
        )}

        {ss && (
          <>
            <Tile className="lg:col-span-8" no="BLOK 04 · KINERJA" title="Nilai project 36 bulan terakhir" source="scoring">
              <AreaTrend data={trend} x="ym" y="nilai" name="Nilai project" color="var(--s3)" avg={trend.reduce((s, t) => s + t.nilai, 0) / Math.max(1, trend.length)} />
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {years.slice(-4).map((y) => (
                  <div key={y.tahun} className="rounded-2xl bg-surface-2 px-3 py-2.5">
                    <div className="font-mono text-[11px] text-ink-3">{y.tahun}</div>
                    <div className="num text-[16px] font-semibold">{fmt.rpc(y.nilai)}</div>
                    <div className="text-[11.5px] text-ink-3">{y.n} project · {y.yoy !== null ? <Delta v={y.yoy} goodWhen="up" /> : "—"}</div>
                  </div>
                ))}
              </div>
            </Tile>
            <Tile className="lg:col-span-4" no="BLOK 05 · PORTOFOLIO" title="Level client" source="scoring" action={<Link href="/klien" className="arrow-btn" aria-label="Client"><ArrowUpRight className="h-4 w-4" /></Link>}>
              <div className="space-y-3">
                {ss.levels.map((l) => (
                  <div key={l.level}>
                    <div className="mb-1 flex items-center justify-between text-[12.5px]"><LevelBadge level={l.level} /><span className="num text-ink-2">{l.n} · {fmt.rpc(l.nilai)}</span></div>
                    <Meter value={l.n} max={Math.max(1, ss.nClients)} color={`var(--c-${l.level === "HIGH RISK" ? "risk" : l.level.toLowerCase()})`} />
                  </div>
                ))}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 text-[12px]">
                <MiniKV k="Rata-rata skor" v={`${fmt.n2(ss.avgScore)} / 5`} />
                <MiniKV k="Retention" v={fmt.pct(ss.repeat / Math.max(1, ss.nClients), false)} />
                <MiniKV k="Telat bayar > 21 hr" v={String(ss.lateClients)} />
                <MiniKV k="Top 20% client" v={fmt.pct(ss.top20Share, false)} />
              </div>
            </Tile>
          </>
        )}

        {mat && (
          <>
            <Tile className="lg:col-span-6" no="BLOK 06 · HARGA BELI" title="Perubahan harga beli per bulan" source="accurate">
              <GroupedBars data={monthlyChanges(mat.purchases, 12)} x="ym" series={[{ key: "naik", name: "Naik", color: "var(--s8)" }, { key: "turun", name: "Turun", color: "var(--s1)" }]} />
            </Tile>
            <Tile className="lg:col-span-6" no="BLOK 07 · KATEGORI" title="Kategori material paling sering naik" source="accurate">
              <ul className="space-y-3">
                {categoryRises(mat.materials).slice(0, 6).map((c, _, arr) => (
                  <li key={c.kategori}>
                    <div className="mb-1 flex justify-between text-[12.5px]"><span>{c.kategori}</span><span className="num text-ink-2">{c.naik} dari {c.total}</span></div>
                    <Meter value={c.naik} max={Math.max(1, arr[0]?.naik ?? 1)} color="var(--s2)" />
                  </li>
                ))}
              </ul>
            </Tile>
          </>
        )}

        {job && mat && (
          <Tile className="lg:col-span-12" no="BLOK 08 · INTEGRASI" title="Aliran data antar spreadsheet" action={<Link href="/panel/integrasi" className="arrow-btn" aria-label="Integrasi"><ArrowUpRight className="h-4 w-4" /></Link>}>
            <IntegrationMap
              counts={{ hpp: job.jobs.length, staff: staff.published.length, accurate: mat.materials.length, scoring: sc.clients.length }}
              modes={{ hpp: job.status.mode, staff: staff.status.mode, accurate: mat.status.mode, scoring: sc.status.mode }}
            />
          </Tile>
        )}
      </div>
    </>
  );
}

async function ApprovalStrip({ viewer }: { viewer: Viewer }) {
  const panel = await getPanelData();
  const decide = viewer.perms.includes("approval.putuskan");
  const list = decide ? panel.approvals.filter((a) => a.status === "MENUNGGU") : panel.approvals.filter((a) => a.pemohon === viewer.email);
  if (!list.length && !decide) return null;
  return (
    <Tile no="PERSETUJUAN HARGA" title={decide ? `${list.length} pengajuan menunggu keputusan Anda` : "Status pengajuan saya"} action={<Link href="/panel/persetujuan" className="arrow-btn" aria-label="Persetujuan"><ArrowUpRight className="h-4 w-4" /></Link>}>
      {list.length ? (
        <div className="grid gap-3 md:grid-cols-3">
          {list.slice(0, 3).map((a) => (
            <Link key={a.id} href="/panel/persetujuan" className="rounded-2xl bg-surface-2 p-4 transition hover:bg-surface-3">
              <div className="flex items-center justify-between"><span className="font-mono text-[11px] text-ink-3">{a.id}</span><StatusPill tone={a.status === "MENUNGGU" ? "warn" : a.status === "DISETUJUI" ? "good" : "bad"}>{a.status}</StatusPill></div>
              <div className="mt-1 truncate text-[14px] font-semibold">{a.kapal}</div>
              <div className="num text-[12.5px] text-ink-2">{fmt.rp(a.diajukan)} <span className="text-ink-3">vs min {fmt.rpc(a.minimum)}</span></div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-[13px] text-ink-3"><ShieldCheck className="h-4 w-4" />Tidak ada pengajuan yang menunggu.</div>
      )}
    </Tile>
  );
}

function Kpi({ label, value, sub, href, color }: { label: string; value: string; sub: React.ReactNode; href: string; color: string }) {
  return (
    <Link href={href} className="tile group flex flex-col p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-[12px] font-medium text-ink-2"><span className="h-2 w-2 rounded-full" style={{ background: color }} />{label}</div>
        <span className="arrow-btn !h-8 !w-8 shrink-0"><ArrowUpRight className="h-3.5 w-3.5" /></span>
      </div>
      <div className="num mt-3 text-[34px] font-light leading-none tracking-[-0.03em]">{value}</div>
      <div className="mt-auto pt-3 text-[12px] text-ink-3">{sub}</div>
    </Link>
  );
}

function MiniKV({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 p-3">
      <div className="text-ink-3">{k}</div>
      <div className="num text-[17px] font-semibold">{v}</div>
    </div>
  );
}

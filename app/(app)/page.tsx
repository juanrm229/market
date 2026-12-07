import Link from "next/link";
import { Suspense } from "react";
import { Guard, PageSkeleton } from "@/components/Guard";
import { Icon, type IconName } from "@/components/icons/Icon";
import { Chip, Delta, ModeBanner, PageTitle, Plate, Stat } from "@/components/ui/kit";
import { fmt } from "@/lib/format";
import { getCtx, getParamLog, getPublishedState, resourceViews } from "@/lib/hpp/service";
import { ROLE_META, type Viewer } from "@/lib/rbac";

export const metadata = { title: "Beranda" };

function Shortcut({ href, icon, title, desc }: { href: string; icon: IconName; title: string; desc: string }) {
  return (
    <Link href={href} className="plate group flex items-start gap-3 p-4 transition-colors hover:bg-plate-2">
      <Icon name={icon} size={30} className="shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-semibold">{title}</div>
        <div className="text-[12.5px] text-ink-2">{desc}</div>
      </div>
      <Icon name="arrow-ne" size={16} className="text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Link>
  );
}

async function Data({ v }: { v: Viewer }) {
  const can = (p: string) => (v.perms as string[]).includes(p);
  const c = await getCtx();
  const pub = await getPublishedState(c);
  const costView = can("hpp.lihat");
  const draftDiff = pub.rows.filter((r) => {
    const j = c.snap.jobs.find((x) => x.kode === r.kode);
    return j?.acuan != null && Math.abs(j.acuan - r.acuan) > 0.5;
  }).length;
  const tinjau = c.snap.jobs.filter((j) => /^TINJAU/i.test(j.status)).length;
  const res = costView ? resourceViews(c) : [];
  const karantina = res.filter((r) => r.state === "KARANTINA");
  const noRef = res.filter((r) => r.state === "TANPA REFERENSI").length;
  const live = res.filter((r) => r.state === "LIVE").length;
  const log = can("parameter.lihat") ? (await getParamLog(6)) : [];
  const movers = costView
    ? [...c.snap.jobs].filter((j) => j.acuanDelta !== null && Math.abs(j.acuanDelta) > 0.0005).sort((a, b) => Math.abs(b.acuanDelta!) - Math.abs(a.acuanDelta!)).slice(0, 6)
    : [];
  const today = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <>
      <ModeBanner items={[{ name: "Kalkulator HPP", mode: c.engine.mode, error: c.engine.error }, { name: "Control Panel", mode: c.store.mode, error: c.store.error }]} />
      <PageTitle
        no={`01 · BERANDA · ${today.toUpperCase()}`}
        title={`Halo, ${v.name.split(" ")[0]}`}
        desc={<>Anda masuk sebagai <b>{ROLE_META[v.role].label}</b>. Situs ini adalah acuan harga perusahaan — estimasi, HPP, dan harga jual dalam satu sumber yang sama dengan Kalkulator HPP.</>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Periode harga berlaku" value={pub.active ? pub.active.id.split(" ")[0].replace("DH-", "") : "–"} icon="stamp" href="/harga-jual" sub={pub.active ? `${pub.active.id.split(" ")[1] ?? ""} · ${pub.active.jumlah} pekerjaan` : "belum diterbitkan"} />
        {can("harga.draf") && <Stat label="Draf ≠ harga terbit" value={draftDiff} unit="pekerjaan" icon="diff" tone={draftDiff ? "warn" : "good"} href="/harga-jual" sub={draftDiff ? "menunggu penerbitan Lead" : "sinkron"} />}
        {costView && <Stat label="Perlu ditinjau" value={tinjau} unit="pekerjaan" icon="warn" tone={tinjau ? "warn" : "good"} href="/hpp" sub="HPP vs pasar di luar batas" />}
        {costView && <Stat label="Consumable dari Accurate" value={live} unit={`/ ${res.length}`} icon="cloud" tone="good" href="/consumable" sub={`${karantina.length} karantina · ${noRef} tanpa referensi`} />}
        {!costView && <Stat label="Mulai berlaku" value={pub.active ? fmt.dateShort(pub.active.mulai) : "–"} icon="tag" sub="semua harga belum PPN" />}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="dim">Jalan pintas</div>
          <Shortcut href="/estimasi" icon="plan" title="Estimasi" desc="Hitung nilai pekerjaan docking dari ukuran kapal & lingkup." />
          {can("hpp.lihat") && <Shortcut href="/hpp" icon="hull" title="Database HPP" desc="Cari pekerjaan, lihat komponen biaya sampai rumusnya." />}
          {can("parameter.lihat") && <Shortcut href="/parameter" icon="dials" title="Parameter" desc="Ubah asumsi dan lihat dampaknya ke seluruh harga." />}
          {can("consumable.lihat") && <Shortcut href="/consumable" icon="rod" title="Consumable" desc="Harga bahan habis pakai dari Accurate." />}
          <Shortcut href="/harga-jual" icon="tag" title="Harga Jual" desc="Acuan harga resmi per periode — jasa & material." />
        </div>

        <div className="space-y-5">
          {costView && (
            <Plate no="Papan draf" title="Pergeseran acuan vs baseline" action={<Link href="/harga-jual" className="text-[12px] font-medium text-accent hover:underline">Semua →</Link>}>
              {movers.length === 0 ? <p className="text-[13px] text-ink-3">Harga acuan sama dengan baseline Kalkulator HPP.</p> : (
                <ul className="divide-y divide-rule">
                  {movers.map((j) => (
                    <li key={j.kode} className="flex items-center gap-2 py-2 text-[13px]">
                      <span className="mono w-16 text-ink-3">{j.kode}</span>
                      <span className="min-w-0 flex-1 truncate">{j.pekerjaan}</span>
                      <span className="mono num text-ink-3">{fmt.n(j.acuanBase)}→{fmt.n(j.acuan)}</span>
                      <Delta v={j.acuanDelta} className="w-16 justify-end" goodWhen="neutral" />
                    </li>
                  ))}
                </ul>
              )}
            </Plate>
          )}
          {karantina.length > 0 && (
            <Plate no="Radar" title="Consumable karantina" action={<Link href="/consumable" className="text-[12px] font-medium text-accent hover:underline">Tinjau →</Link>}>
              <ul className="divide-y divide-rule">
                {karantina.slice(0, 5).map((r) => (
                  <li key={r.code} className="flex items-center gap-2 py-2 text-[13px]">
                    <Chip tone="warn" icon="warn">karantina</Chip>
                    <span className="min-w-0 flex-1 truncate">{r.name}</span>
                    <Delta v={r.diff} />
                  </li>
                ))}
              </ul>
            </Plate>
          )}
          {log.length > 0 && (
            <Plate no="Jejak" title="Perubahan parameter terakhir" bodyClassName="p-0">
              <ul className="divide-y divide-rule">
                {log.map((l, i) => (
                  <li key={i} className="px-4 py-2 text-[12.5px]">
                    <div className="flex justify-between gap-2"><b className="truncate">{l.nama}</b><span className="mono shrink-0 text-ink-3">{l.waktu}</span></div>
                    <div className="mono text-[11.5px] text-ink-2">{l.dari} → {l.ke}</div>
                    <div className="truncate text-[11.5px] text-ink-3">{l.oleh} · {l.alasan}</div>
                  </li>
                ))}
              </ul>
            </Plate>
          )}
        </div>
      </div>
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="beranda.lihat">{(v) => <Data v={v} />}</Guard>
    </Suspense>
  );
}

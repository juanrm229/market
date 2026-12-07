import { Empty, Plate } from "@/components/ui/kit";
import { fmt } from "@/lib/format";
import type { ArchiveRow } from "@/lib/hpp/store";

export function History({ rows, withHpp, all }: { rows: ArchiveRow[]; withHpp: boolean; all: boolean }) {
  return (
    <div className="no-print mt-8">
      <Plate no="Arsip" title={all ? "Riwayat estimasi tim" : "Riwayat estimasi saya"} bodyClassName="p-0">
        {rows.length === 0 ? <Empty icon="history" title="Belum ada estimasi tersimpan">Gunakan tombol “Simpan ke arsip estimasi” setelah menghitung.</Empty> : (
          <div className="overflow-x-auto scroll-thin">
            <table className="tbl min-w-[760px]">
              <thead><tr><th>Waktu</th>{all && <th>Oleh</th>}<th>Kapal</th><th>Jenis</th><th className="text-right">L×B×D</th><th className="text-right">Acuan</th><th className="text-right">Minimum</th>{withHpp && <th className="text-right">HPP</th>}</tr></thead>
              <tbody>
                {rows.map((a, i) => (
                  <tr key={i}>
                    <td className="mono whitespace-nowrap text-[11.5px]">{a.waktu}</td>
                    {all && <td className="text-[12px]">{a.oleh}</td>}
                    <td><b>{a.kapal}</b><div className="text-[11px] text-ink-3">{a.owner}</div></td>
                    <td className="text-[12.5px]">{a.jenis}</td>
                    <td className="mono num text-right text-[12px]">{fmt.n1(a.L)}×{fmt.n1(a.B)}×{fmt.n2(a.D)}</td>
                    <td className="mono num text-right">{fmt.rp(a.acuan)}</td>
                    <td className="mono num text-right text-ink-2">{fmt.rp(a.minimum)}</td>
                    {withHpp && <td className="mono num text-right text-ink-3">{fmt.rp(a.hpp)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Plate>
    </div>
  );
}

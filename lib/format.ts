/* Format angka & tanggal gaya Indonesia. */
const nf0 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const fmt = {
  n: (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? "–" : nf0.format(v)),
  n1: (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? "–" : nf1.format(v)),
  n2: (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? "–" : nf2.format(v)),
  rp: (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? "–" : `Rp ${nf0.format(Math.round(v))}`),
  /** Rp 151,3 M / Rp 284,4 jt */
  rpc: (v: number | null | undefined) => {
    if (v === null || v === undefined || Number.isNaN(v)) return "–";
    const a = Math.abs(v);
    if (a >= 1e12) return `Rp ${nf1.format(v / 1e12)} T`;
    if (a >= 1e9) return `Rp ${nf1.format(v / 1e9)} M`;
    if (a >= 1e6) return `Rp ${nf1.format(v / 1e6)} jt`;
    if (a >= 1e3) return `Rp ${nf0.format(v / 1e3)} rb`;
    return `Rp ${nf0.format(v)}`;
  },
  /** fraksi → "+12,5%" */
  pct: (v: number | null | undefined, sign = true) => {
    if (v === null || v === undefined || Number.isNaN(v)) return "–";
    const s = nf1.format(v * 100) + "%";
    return sign && v > 0 ? "+" + s : s;
  },
  date: (iso: string | null | undefined) => {
    if (!iso) return "–";
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    return `${m[3]} ${BULAN[Number(m[2]) - 1]} ${m[1]}`;
  },
  dateShort: (iso: string | null | undefined) => {
    if (!iso) return "–";
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    return `${m[3]} ${BULAN[Number(m[2]) - 1]} ${m[1].slice(2)}`;
  },
  month: (ym: string) => {
    const m = ym.match(/^(\d{4})-(\d{2})/);
    return m ? `${BULAN[Number(m[2]) - 1]} ${m[1].slice(2)}` : ym;
  },
};

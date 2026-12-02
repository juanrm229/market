# MNB Yard OS

Website internal PT Meranti Nusa Bahari yang menyatukan empat spreadsheet kerja ke satu sistem
dengan level pengguna:

| Spreadsheet | Dipakai untuk |
|---|---|
| **Kalkulator HPP** | HPP, markup, harga pasar (HARGA GALANGAN KALTIM), register periode terbit |
| **Staff Workspace** | Harga terbit (DB_HARGA), harga jual material (SRC_MATERIAL), model workload W3, ARSIP ESTIMASI |
| **Accurate Live** | Harga beli dari faktur Accurate, riwayat harga, stok gudang |
| **Smart Client Scoring** | DATA PROJECT, CLIENT SCORING, dasar pipeline docking |
| **MNB Control Panel** *(baru)* | PENGGUNA, AKSES, PERSETUJUAN, LOG AKTIVITAS |

Dibangun dengan **Next.js 16** (App Router, Cache Components + Partial Prerendering, Server Actions,
`proxy.ts`), **React 19**, **Tailwind CSS 4**, Motion, Recharts, TanStack Virtual, cmdk, Zod.

## Level pengguna

| Fitur | Staff | Komersil | Lead Marketing | Superadmin |
|---|:-:|:-:|:-:|:-:|
| Estimasi & workload, simpan ke arsip | ✓ | ✓ | ✓ | ✓ |
| Database harga jual (minimum & acuan) | ✓ | ✓ | ✓ | ✓ |
| Harga jual material terbaru (tanpa vendor) | ✓ | ✓ | ✓ | ✓ |
| Ajukan harga di bawah minimum | ✓ | ✓ | ✓ | ✓ |
| Arsip estimasi semua orang | | ✓ | ✓ | ✓ |
| Client Intelligence, Client 360, pipeline, input project | | ✓ | ✓ | ✓ |
| HPP & margin, database HPP, pembanding pasar | | | ✓ | ✓ |
| Harga beli Accurate, vendor, faktur, stok | | | ✓ | ✓ |
| Memutuskan persetujuan harga, log aktivitas, integrasi | | | ✓ | ✓ |
| Kelola pengguna & matriks akses | | | | ✓ |

Matriks ini adalah default dan dapat diubah Superadmin di **Control Panel → Matriks akses**
(tersimpan di tab AKSES). Pembatasan dilakukan **di server**: data yang tidak diizinkan tidak pernah
dikirim ke browser (mis. level Staff menerima harga jual dari SRC_MATERIAL, bukan harga beli).

## Fitur utama

- **Beranda**: peta galangan tampak atas (kapal di dock/sandar dari DATA PROJECT), periode terbit,
  radar harga, pipeline, kinerja. Isinya menyesuaikan level.
- **Estimasi & Workload**: port mesin W3 (Formula Lloyd's terkalibrasi) dan format RB. Hasilnya sudah
  dicocokkan dengan sheet sampai ke rupiah (TB 26 × 8 × 3,6 m → acuan Rp 284.371.726, minimum
  Rp 262.717.559). Termasuk skenario replating, beban kerja B&P, kebutuhan bahan, 3 proyek termirip,
  simulasi negosiasi, pengajuan harga di bawah minimum, cetak/CSV.
- **Control Panel**: pengguna, matriks akses, persetujuan harga (Staff mengajukan → Lead Marketing
  memutuskan), log aktivitas, status integrasi + sinkron ulang.
- **⌘K**: pencarian global (pekerjaan, material, client, kapal) yang disaring per level.
- Tema terang ("soft UI") dan gelap ("Yard OS"), responsif sampai ponsel.

## Menjalankan

```bash
npm install
npm run dev
```

Tanpa variabel environment, website berjalan dalam **mode demo**: data sintetis dan login
"coba sebagai" untuk setiap level. Tidak ada data perusahaan di repo ini.

```bash
npm test        # uji mesin estimasi & skor
npm run build   # build produksi
```

## Menghubungkan ke spreadsheet asli

1. **Service account**: Google Cloud Console → aktifkan *Google Sheets API* → buat service account →
   buat key JSON. Isi `GOOGLE_SERVICE_ACCOUNT_EMAIL` dan `GOOGLE_PRIVATE_KEY`.
2. **Bagikan** kelima spreadsheet ke email service account. Gunakan peran *Editor* untuk Staff Workspace,
   Client Scoring dan MNB Control Panel (website menulis ke sana). Peran *Viewer* cukup untuk yang lain.
3. Isi `SHEET_HPP_ID`, `SHEET_STAFF_ID`, `SHEET_ACCURATE_ID`, `SHEET_SCORING_ID`, `SHEET_PANEL_ID`
   (bagian URL di antara `/d/` dan `/edit`).
4. **Login Google**: buat OAuth client ID (Web application) dengan redirect URI
   `https://DOMAIN/api/auth/callback`. Isi `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `APP_URL`,
   `AUTH_SECRET` (`openssl rand -base64 32`) dan `SUPERADMIN_EMAILS` untuk login pertama.
5. `SHEETS_WRITE_ENABLED=true` agar simpan estimasi & input project ditulis ke sheet.
6. Opsional: pasang `apps-script/WebsiteBridge.gs` di tiap spreadsheet dan isi `REVALIDATE_TOKEN`
   supaya website langsung segar setelah sinkron Accurate / terbit harga.

Begitu spreadsheet live atau login Google dipasang, login demo otomatis mati.
Daftar lengkap variabel ada di `.env.example`.

## Struktur

```
app/(app)/            halaman setelah login (beranda, estimasi, arsip, harga-jasa, material,
                      klien, pipeline, panel/*)
app/login             halaman masuk
app/api/auth/*        OAuth Google, login demo, keluar
app/api/{search,material,revalidate}
app/actions.ts        server actions (semua dicek level & dicatat ke log)
lib/data.ts           pembaca 4 spreadsheet (cache per sumber, fallback demo)
lib/panel.ts          pengguna, akses, persetujuan, log (MNB Control Panel)
lib/rbac.ts           level, izin, menu
lib/engine/           mesin estimasi W3 & skor client (+ tes)
components/YardMap    peta galangan
proxy.ts              gerbang sesi
```

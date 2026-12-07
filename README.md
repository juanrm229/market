# MNB Yard OS — acuan harga galangan

Situs internal PT Meranti Nusa Bahari yang menjadikan **Kalkulator HPP** (Google Sheets) sebagai satu-satunya acuan harga.
Tiga modul saja: **Estimasi**, **HPP**, **Harga Jual** — ditambah pengelolaan **Parameter** & **Consumable** dan **Control Panel**.
Fitur penawaran/negosiasi/client scoring sengaja tidak ada.

## Cara kerja

```
Kalkulator HPP (Sheets)  ──baca──▶  mesin rumus situs  ◀── override ── Parameter & Consumable (Komersil/Lead)
                                          ▲                         ▲
                           Accurate API ──┘ harga faktur terbaru    └── disimpan di Google Sheet "MNB Control Panel"
                                          │
                                          ▼
                       draf HPP & harga ──Lead terbitkan──▶ periode harga ──▶ Staff (Estimasi, Harga Jual)
```

* **Mesin rumus** (`lib/hpp/formula.ts`, `workbook.ts`): membaca seluruh sheet yang direferensikan Kalkulator HPP dan menghitung ulang rumusnya
  (subset fungsi Google Sheets yang dipakai kalkulator). Sel yang bergantung fungsi tak didukung (mis. `IMPORTRANGE`, `REGEX*`) dibekukan di nilai terakhir sheet.
  Kalkulator HPP **tidak pernah ditulis** oleh situs — perubahan hanya berupa override di Control Panel.
* **Parameter**: seluruh input di sheet `PARAMETER` / `02 PARAMETER` (+ `MARKUP_MATERIAL` milik situs). Pratinjau dampak ke semua pekerjaan sebelum diterapkan; alasan wajib, tercatat di `PARAMETER LOG`.
* **Consumable**: harga dari faktur pembelian **Accurate Online API** menimpa kolom harga material. Lonjakan melewati `LIVE_CEK` (30%) → *karantina*. Komersil/Lead bisa mengunci harga manual, mengganti referensi barang, atau faktor satuan.
* **Harga terbit**: Lead Marketing (atau Superadmin) membekukan hasil hitung sebagai *periode*. Staff hanya melihat periode berlaku; HPP & harga beli tidak dikirim ke browser level Staff.

## Level akses (dapat diubah di Control Panel ▸ Matriks akses)

| Level | Bisa |
|---|---|
| Staff | Estimasi, Harga Jual (periode terbit), arsip estimasi sendiri |
| Komersil | + HPP & rincian, ubah Parameter/Consumable (draf), tarik Accurate, lihat draf harga |
| Lead Marketing | + **terbitkan periode harga**, log, integrasi |
| Superadmin | semuanya + pengguna & matriks akses |

## Menjalankan

```bash
npm install
npm run dev          # tanpa env apa pun = MODE DEMO (data sintetis, login demo 4 level)
npm test             # mesin rumus, model HPP, klien Accurate, estimator
npm run build
```

Isi `.env.example` → `.env.local` untuk terhubung ke data sungguhan:

1. **Google service account** → bagikan *Kalkulator HPP* (Viewer), *Accurate Live* (Viewer), *MNB Control Panel* (Editor). Isi `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `SHEET_HPP_ID`, `SHEET_ACCURATE_ID`, `SHEET_PANEL_ID`.
2. **Login Google**: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_SECRET`, `APP_URL`, `SUPERADMIN_EMAILS`.
3. **Accurate**: `ACCURATE_API_TOKEN` + `ACCURATE_SIGNATURE_SECRET` (Accurate ▸ API Token). Uji lewat Control Panel ▸ Integrasi ▸ *Tes koneksi Accurate*. Bila nama field faktur berbeda: `ACCURATE_FIELD_*`.
4. **Tarikan terjadwal**: `CRON_SECRET` — `vercel.json` memanggil `/api/cron/accurate` tiap hari 05.00 WIB.
5. Opsional: `REVALIDATE_TOKEN` agar Apps Script di Kalkulator HPP bisa memanggil `POST /api/revalidate {"token":"…","source":"hpp"}` setelah rumus berubah (tanpa itu situs memuat ulang tiap 10 menit atau lewat tombol *Muat ulang* di Integrasi).

> Repo ini **publik**: jangan commit ID spreadsheet, kunci, maupun data HPP asli. Data demo bersifat sintetis.

## Struktur

* `lib/hpp/` — mesin rumus, crawler sheet, model (parameter/consumable/pekerjaan/rincian), what-if, store Control Panel, service
* `lib/accurate.ts` — klien Accurate Online (tanda tangan HMAC, faktur pembelian, harga bersih per satuan)
* `components/icons/` — set ikon orisinal 55 buah · `components/ui/kit.tsx` — komponen desain "Lembar Lofting"
* `app/(app)/` — Beranda, Estimasi, HPP, Parameter, Consumable, Harga Jual, Control Panel

## Catatan jujur

* Klien Accurate diuji dengan mock, **belum** dengan database Accurate sungguhan — gunakan *Tes koneksi* dulu.
* Cold start memuat puluhan sheet (±10 MB JSON); hasilnya disimpan di memori instance 10 menit.
* Modul lama (client scoring, pipeline, persetujuan) dapat dipulihkan dari commit `a98f4c2`.

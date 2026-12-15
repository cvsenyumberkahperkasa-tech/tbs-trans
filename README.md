# TBS TRANS Management System

Aplikasi web untuk **pembukuan & administrasi bisnis travel / sewa kendaraan**: jadwal booking, armada, sopir, pelanggan, keuangan, dan laporan.
Dibangun dengan **Google Apps Script** dan memakai **Google Spreadsheet sebagai database** (file `TBS_TRANS_DATABASE`).

![Dashboard](docs/dashboard.png)

## Fitur

| Modul | Isi |
|---|---|
| **Dashboard** | Pemasukan, pengeluaran, laba kas bulan ini (+ perbandingan bulan lalu), piutang, grafik 6 bulan, keberangkatan 7 hari ke depan, status armada hari ini, tagihan belum lunas, peringatan perjalanan yang belum diselesaikan |
| **Jadwal & Booking** | Daftar + **kalender**, filter (status, pembayaran, tanggal), cek **bentrok armada/sopir**, DP langsung saat booking, status Booking → Berjalan → Selesai / Batal, detail perjalanan, **invoice cetak/PDF**, tombol **WhatsApp** konfirmasi |
| **Keuangan** | Pemasukan & pengeluaran, kategori, metode bayar, terhubung ke booking (laba per perjalanan), filter periode, export Excel |
| **Laporan** | Laba Rugi, Buku Kas (saldo berjalan), Piutang, Per Armada, Per Sopir, Per Pelanggan, Rekap Bulanan — export **Excel** & cetak **PDF** |
| **Data master** | Armada, Sopir, Pelanggan (pelanggan otomatis tersimpan dari booking) |
| **Pengguna & hak akses** | Login email + PIN (di-hash). Peran: **Pemilik**, **Admin**, **Lihat Saja** |
| **Riwayat aktivitas** | Jejak siapa mengubah apa & kapan (sheet `RIWAYAT`) |
| **Pengaturan** | Profil usaha, rekening, catatan invoice, warna aplikasi, mode gelap |

Mendukung HP (tampilan responsif) dan komputer.

## Instalasi (cara tercepat, ±10 menit, tanpa GitHub)

1. **Unggah database**: upload `TBS_TRANS_DATABASE.xlsx` ke Google Drive → klik kanan → *Buka dengan Google Spreadsheet* → **File › Simpan sebagai Google Spreadsheet**.
2. Di Google Sheet itu buka **Ekstensi › Apps Script**.
3. Hapus isi `Code.gs` bawaan. Buat file sesuai isi folder `src/` (tombol **+** › *Script* untuk `.gs`, *HTML* untuk `.html`; nama tanpa ekstensi):
   `Code`, `Db`, `Auth`, `Services`, `Setup` (Script) dan `Index`, `Styles`, `ScriptCore`, `ScriptJadwal`, `ScriptViews` (HTML). Salin isinya.
   Lalu **Project Settings ⚙ › Show "appsscript.json"** dan samakan isinya dengan `src/appsscript.json`.
4. Klik **Simpan**, kembali ke Google Sheet, **muat ulang** halaman. Muncul menu **TBS TRANS** → **1. Siapkan / rapikan database** (izinkan akses saat diminta).
   Langkah ini menambah kolom `PIN Hash` di sheet `ADMIN`, memberi format kolom, dropdown status, dan pengaturan bawaan. **Data lama Anda tidak diubah.**
5. Di Apps Script: **Deploy › New deployment › Web app** → *Execute as*: **Me**, *Who has access*: **Anyone** → **Deploy**. Salin URL-nya.
6. Buka URL → layar **Buat akun Pemilik** → isi nama, email, PIN. Selesai. Tambahkan admin lain di menu **Pengguna**.

> Simpan URL aplikasi di layar utama HP (Chrome › *Tambahkan ke layar utama*) agar terasa seperti aplikasi.

## Jalur GitHub Pages (disarankan, aman dibuka di HP)

Tampilan di-host di GitHub Pages, data tetap di Google Sheet.

1. **Apps Script**: pasang kode `src/` (lihat Instalasi di atas), jalankan *Siapkan database*, lalu **Deploy › New deployment › Web app** (Execute as: Me, Access: Anyone). Salin **Web app URL** (berakhiran `/exec`).
2. **GitHub**: buat repo baru (nama bebas, mis. `tbs-trans`). Unggah seluruh isi folder ini (**Add file › Upload files**, seret semua isi folder hasil ekstrak termasuk folder `.github`).
3. Di repo: **Settings › Pages › Source: GitHub Actions**.
4. Di repo: **Settings › Secrets and variables › Actions › tab Variables › New repository variable** → Name: `API_URL`, Value: Web app URL dari langkah 1.
5. Tab **Actions** › jalankan workflow **Publikasi tampilan ke GitHub Pages** (atau lakukan commit apa saja). Setelah hijau, alamat aplikasi: `https://<akun-anda>.github.io/<nama-repo>/`.
6. Buka alamat itu di HP/komputer → buat akun Pemilik → selesai. Setiap perubahan kode yang di-push akan otomatis terbit.

> Repo **private** untuk GitHub Pages butuh paket berbayar. Repo **public** aman: tidak ada data/rahasia di kode, data ada di Google Sheet Anda dan hanya bisa dibuka dengan email + PIN. Jangan pernah mengunggah file `.xlsx` data pelanggan ke repo public.

Mengubah tampilan di lokal: `node build-web.js` menghasilkan `dist/index.html`.

## Memakai GitHub untuk sinkron kode ke Apps Script (opsional)

```bash
git init
git add .
git commit -m "TBS TRANS v1.0.0"
git branch -M main
git remote add origin https://github.com/<akun-anda>/tbs-trans.git   # repo PRIVATE disarankan
git push -u origin main
```

**Sinkron ke Apps Script dengan clasp**

```bash
npm install
npx clasp login
cp .clasp.json.example .clasp.json      # isi scriptId (Apps Script › Project Settings › Script ID)
npx clasp push                           # kirim kode ke Apps Script
```

**Auto-deploy tiap `git push`** (opsional): tambahkan secrets `CLASPRC_JSON` (isi `~/.clasprc.json`), `SCRIPT_ID`, dan `DEPLOYMENT_ID` (opsional) di *GitHub › Settings › Secrets and variables › Actions*. Workflow ada di `.github/workflows/deploy.yml`.

> ⚠️ Jangan commit file `.xlsx` data pelanggan, `.clasp.json`, atau `.clasprc.json` ke repo publik (sudah ada di `.gitignore`).

## Struktur database (Google Sheet)

Sheet yang dipakai: `JADWAL`, `KEUANGAN`, `ARMADA`, `SOPIR`, `PELANGGAN`, `ADMIN`, `RIWAYAT`, `PENGATURAN`.
Kolom dibaca berdasarkan **nama header baris 1**, jadi urutan kolom boleh Anda ubah dan kolom tambahan Anda sendiri tidak akan terganggu. Anda tetap bisa mengedit data langsung di Sheet kapan saja; tekan tombol ⟳ di aplikasi untuk memuat ulang.

- `JADWAL.Status Perjalanan`: Booking · Berjalan · Selesai · Batal
- `KEUANGAN.Jenis Transaksi`: Pemasukan · Pengeluaran (opsional dikaitkan ke `ID Booking`)
- Pembayaran booking dihitung otomatis dari transaksi **Pemasukan** yang memiliki `ID Booking` tersebut → status *Belum Bayar / DP / Lunas*.
- Biaya perjalanan (BBM, tol, uang jalan) yang dikaitkan ke booking dipakai untuk **laba per armada / sopir**.

## Hak akses

| | Lihat Saja | Admin | Pemilik |
|---|:-:|:-:|:-:|
| Melihat semua data & laporan | ✅ | ✅ | ✅ |
| Tambah/ubah booking, transaksi, master | ❌ | ✅ | ✅ |
| Hapus transaksi & data master | ❌ | ❌ | ✅ |
| Kelola pengguna, pengaturan, riwayat | ❌ | ❌ | ✅ |

## Lupa PIN?
Pemilik Google Sheet: menu **TBS TRANS › Reset PIN pengguna** (hanya bisa dijalankan dari dalam Google Sheet).

## Keamanan
- PIN disimpan sebagai hash SHA-256 + salt; sesi 6 jam; 5 kali salah → dikunci 10 menit.
- Aplikasi berjalan atas nama pemilik Google Sheet; pengguna lain **tidak perlu** akses ke Sheet.
- Batasi akses edit Google Sheet hanya untuk pemilik. Gunakan *File › Riwayat versi* sebagai cadangan, dan sesekali *File › Buat salinan*.

## Memperbarui aplikasi
Ubah kode → `clasp push` (atau salin ke editor) → **Deploy › Manage deployments › ✏ › Version: New version › Deploy**. URL tidak berubah.

## Struktur proyek
```
src/
  Code.gs        pintu masuk web app + router API (hak akses per aksi)
  Db.gs          lapisan database spreadsheet (baca/tulis berdasarkan header)
  Auth.gs        login PIN, sesi, kunci percobaan gagal
  Services.gs    logika booking, keuangan, master, pengguna, pengaturan
  Setup.gs       siapkan database + menu Google Sheet
  Index.html     kerangka halaman
  Styles.html    tampilan (tema, responsif, mode gelap, cetak)
  Script*.html   logika antarmuka
```

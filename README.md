# TBS TRANS v6 - cara memperbarui

## A. Apps Script
1. Buka Apps Script > `Code.gs` > hapus semua isi > tempel isi `Code.gs` dari zip ini > Simpan.
2. Deploy > Manage deployments > pensil > Version: **New version** > Deploy (alamat /exec tetap sama).
3. Di Google Sheet: menu TBS TRANS > **Siapkan database** (wajib, untuk kolom Foto).

## B. GitHub (upload semua file ini, timpa yang lama, lalu Commit)
index.html, config.js, manifest.json, sw.js, icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png

## C. Sambung otomatis (cukup SEKALI)
Di GitHub buka file **config.js** > ikon pensil > isi alamat Apps Script (yang berakhiran /exec):

    window.TBS_API_URL = 'https://script.google.com/macros/s/XXXX/exec';

Commit. Setelah itu semua HP/komputer langsung ke halaman login, tanpa menyambungkan lagi.
Jangan lupa: update berikutnya jangan menimpa config.js yang sudah Anda isi.

## D. Pasang ulang di HP (logo baru)
Hapus ikon lama di layar utama, buka aplikasi 2 kali, lalu Chrome > Instal aplikasi.

## Yang baru
- Ketuk tanggal berjadwal -> daftar booking hari itu; ketuk nama booking -> detail; ketuk tanggal kosong -> booking baru.
- Tombol Excel dan Setoran hanya untuk Pemilik (server juga menolak setoran dari Admin biasa).
- Logo baru. Foto profil: menu Pengaturan > Akun saya > Ganti foto (tiap pengguna untuk dirinya sendiri).

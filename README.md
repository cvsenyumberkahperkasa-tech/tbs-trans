# TBS TRANS v5 - cara memperbarui

## A. Apps Script (backend)
1. Buka Apps Script -> file `Code.gs` -> hapus semua isi, tempel isi `Code.gs` dari zip ini -> Simpan.
2. Deploy > Manage deployments > pensil > Version: **New version** > Deploy (alamat /exec tetap sama).
3. Di Google Sheet: menu TBS TRANS > Siapkan database (sekali saja).

## B. GitHub (tampilan)
Upload 6 file ini ke repo (Add file > Upload files), timpa yang lama, lalu Commit:
`index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`.
Tunggu 1-2 menit, buka aplikasi.

## C. Pasang di HP (ikon logo)
Chrome > menu titik tiga > **Instal aplikasi** / **Tambahkan ke layar utama**.
Jika sudah pernah dipasang: hapus ikon lama, lalu pasang ulang agar logo baru muncul.
Buka aplikasi 2 kali setelah update agar versi terbaru aktif.

## Yang baru
- Kas Admin dibagi **Hiace** dan **Elf** (+ Kas Kantor). Setor ke kantor memilih kas asal.
  Data lama: kas "Admin" dianggap Hiace.
- Kalender di HP: ketuk nama booking -> langsung detail (sama dengan PC).
- Buka lebih cepat: tampilan muncul dari simpanan, data menyusul di belakang.
- Logo di halaman login dan ikon aplikasi.
- Tombol kembali HP: dari halaman lain ke Dashboard; di Dashboard muncul "Keluar dari aplikasi?".

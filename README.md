# TBS TRANS v11 = v9 + Jam Kembali (hanya 2 file berubah)

Urutan pasang (lakukan satu per satu, cek login di antaranya):
1. Apps Script: Code.gs > hapus isi > tempel Code.gs dari zip ini > Simpan > Deploy > Manage deployments > pensil > New version > Deploy.
2. Google Sheet: menu TBS TRANS > Siapkan database (menambah kolom "Jam Kembali" di sheet JADWAL).
3. GitHub: timpa index.html dari zip ini > Commit. (config.js, sw.js, ikon: tidak diubah.)
4. Buka aplikasi 2 kali.

Jika login bermasalah: tempel kembali Code.gs v9 + New version; data tidak rusak.

Baru:
- Isian "Jam kembali" di form booking.
- Lewat tanggal & jam kembali => status Selesai otomatis.
- Di tanggal yang sama, armada tampil "Kosong mulai HH:MM" dan bisa dibooking lagi mulai jam itu.
- Cek bentrok memakai tanggal + jam (juga saat booking diubah).
Semua hal lain sama seperti v9.

# JagaCuan by paamiy

JagaCuan: kalkulator harga jual aman untuk Shopee dan TikTok Shop. Bonus buku *Laris Tanpa Boncos di Shopee*.

## Isi
- `index.html`, `style.css`, `app.js`: tampilan dan alur (hitung 1 produk, bandingkan, batch Excel).
- `engine.js`: rumus potongan dan pencarian harga aman (bisa dites di Node).
- `data/tarif.json`: tarif per kategori, dibuat dari file resmi Shopee dan TikTok Shop (per 1 Des 2026).
- `vendor/xlsx.full.min.js`: cadangan SheetJS kalau CDN tidak terjangkau.

Semua hitungan berjalan di browser. Tidak ada server dan tidak ada data pengguna yang dikirim ke mana pun.

## Deploy ke Vercel
1. Import repo ini di vercel.com (New Project). Framework: Other. Tanpa build command.
2. Selesai. Setiap push ke `main` otomatis terbit ulang.

## Mengubah link buku
Isi `CONFIG.LYNK_URL` di baris atas `app.js`.

## Memperbarui tarif
Ganti file CSV di folder data asli lalu jalankan ulang script konversi, atau edit `data/tarif.json`. Ubah juga `CONFIG.TARIF_LABEL`.

## Otomasi Threads
- `automation/jadwal.json`: naskah dan jadwal post (WIB) serta variasi balasan untuk komentar CUAN dan BUKU.
- `automation/threads.mjs`: dijalankan GitHub Actions tiap 15 menit (`.github/workflows/threads.yml`). Menerbitkan post yang jatuh tempo, membalas komentar berkata kunci secara publik, dan menulis ringkasan performa di halaman Actions.
- Butuh secret repo `THREADS_TOKEN` (token akses Threads jangka panjang, berlaku 60 hari). Tanpa secret, otomasi tidak melakukan apa-apa.
- Uji tanpa mengirim apa pun: `DRY_RUN=1 node automation/threads.mjs`.
- Gambar post ada di folder `promo/` dan diambil Threads dari alamat situs.

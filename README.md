# YouTube Downloader

Aplikasi pribadi untuk menyimpan video YouTube sebagai MP4 dengan suara atau audio MP3. Mendukung tautan video biasa, Shorts, youtu.be, YouTube Music, dan playlist publik. Gunakan hanya untuk konten milik Anda atau yang diizinkan pemiliknya.

## Jalankan dengan Docker Compose

Jalankan dari folder proyek dengan Docker dan Compose yang sudah terpasang.

```sh
docker compose up --build
```

Buka [http://127.0.0.1:3000](http://127.0.0.1:3000). Untuk berhenti, jalankan `docker compose down`.

Image memakai Node.js 24, Python 3, yt-dlp, dan FFmpeg. Container berjalan sebagai pengguna non-root. Compose hanya meneruskan port ke komputer lokal.

## Jalankan langsung dengan Node.js

Siapkan Node.js 22.14 atau lebih baru, serta FFmpeg dan FFprobe di PATH. Di macOS dan Linux, sediakan Python 3 untuk menjalankan yt-dlp. Di Windows, FFmpeg dan FFprobe juga bisa diletakkan di folder `.tools` bersama `yt-dlp.exe`.

```sh
npm ci
npm run dev
```

Buka [http://127.0.0.1:3000](http://127.0.0.1:3000). Untuk menguji versi produksi, hentikan server pengembangan lalu jalankan `npm run build` dan `npm start`.

- Instalasi npm menjalankan `scripts/setup.mjs`. Skrip ini memeriksa SHA-256 sebelum menyimpan [yt-dlp 2026.12.12](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) di `.tools`. Jalankan `npm run setup` untuk memeriksanya kembali.
- Jika memakai yt-dlp sendiri, tentukan `YOUTUBE_DL_PATH` sebagai path absolut di `.env.local`. Untuk melewati pengunduhan saat instalasi, atur `YOUTUBE_DL_SKIP_DOWNLOAD=1` di lingkungan terminal sebelum `npm ci`.
- FFmpeg dan FFprobe diperlukan untuk menggabungkan video dengan suara dan mengonversi MP3. Di Windows keduanya dapat dipasang dengan `winget install Gyan.FFmpeg.Essentials`. Di macOS gunakan `brew install ffmpeg`. Di Debian atau Ubuntu gunakan `sudo apt install ffmpeg`.
- Node.js menjalankan [komponen JavaScript yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/EJS) yang sudah ada di rilis resmi.

## Cara menggunakan

1. Tempel tautan lalu tekan **Cek tautan** atau Enter.
2. Pilih **Video MP4** lalu resolusi, atau **Audio MP3** lalu kualitas audio. Ukuran yang ditampilkan adalah perkiraan. Pilihan resolusi bergantung pada video sumber.
3. Tekan **Unduh** dan biarkan tab terbuka. Periksa daftar unduhan browser setelah selesai.
4. Untuk beberapa video, gunakan tautan `youtube.com/playlist?list=...`. Centang video, pilih kualitas, lalu tambahkan ke antrean. Tautan `watch?v=...&list=...` membuka satu video. Izinkan beberapa unduhan di browser bila diminta.

Pengaturan memungkinkan pola nama berkas seperti `{title} - {resolution}.{ext}`. Browser yang mendukung pemilih lokasi dapat menulis unduhan satuan langsung ke berkas. Antrean dan browser lain memakai unduhan bawaan browser, sehingga berkas besar dapat membutuhkan memori tambahan.

## Batas dan privasi

- Aplikasi ini dirancang untuk satu proses server dan pemakaian lokal. **Tidak ada autentikasi.** Jangan membuka akses internet langsung. Jika perlu akses jarak jauh, gunakan VPN atau reverse proxy yang mewajibkan autentikasi, mempertahankan Host, dan mendukung Server-Sent Events.
- Riwayat 20 unduhan terakhir, tema, dan pengaturan ada di penyimpanan lokal browser. Hapus riwayat dari panel riwayat. Browser memuat gambar pratinjau dari `i.ytimg.com`. Server menghubungi YouTube untuk membaca informasi dan mengunduh media.
- Aplikasi membangun URL HTTPS dari ID yang valid, memanggil yt-dlp tanpa shell, dan membatasi masukan JSON pada 8 KiB. Tautan privat, siaran yang sedang berlangsung, dan video yang memerlukan login tidak didukung.
- Maksimal 50 entri pertama per playlist, tiga pemeriksaan metadata dan dua unduhan aktif secara bersamaan. Batas waktu pemeriksaan satu menit dan pemrosesan unduhan 12 menit. Batas keluaran 1 GiB per berkas. Sediakan ruang tambahan untuk penggabungan video.
- Secara bawaan, seluruh permintaan berbagi kuota 20 pemeriksaan per menit dan lima permintaan unduhan per lima menit. Antrean melanjutkan proses otomatis setelah respons 429. Hanya aktifkan `TRUST_PROXY_HEADERS=true` bila proxy tepercaya selalu menimpa header IP pengunjung.
- Status pekerjaan dan pembatasan permintaan ada di memori serta direset saat server dimulai ulang. Jangan bagikan ID pekerjaan. Berkas sementara di folder `yt-download-*` dibersihkan setelah transfer, saat gagal, atau 15 menit setelah selesai bila belum diambil. Server yang berhenti mendadak dapat meninggalkan berkas sementara.

## Pengembangan

[GitHub Actions](https://github.com/abiiemmm/yt-downloader/actions/workflows/ci.yml) menjalankan dua pemeriksaan otomatis untuk setiap push serta saat pull request dibuka, diperbarui dengan commit baru, atau dibuka kembali.

- **Aplikasi** menjalankan instalasi sesuai lockfile, lint, tes, audit npm, dan build produksi di Node.js 22. Temuan audit tingkat tinggi atau kritis menggagalkan pemeriksaan.
- **Docker Compose** membangun image Node.js 24, memeriksa yt-dlp, FFmpeg, dan FFprobe, lalu menunggu container sehat dan menguji halaman utama. CI tidak mengunduh video dari YouTube.

Jika ada commit baru pada branch atau PR yang sama, CI membatalkan proses lama untuk jenis pemicu tersebut.

| Perintah | Pemeriksaan |
| --- | --- |
| `npm test` | Validasi tautan, data API, pembatasan permintaan, nama berkas, dan pembersihan pekerjaan |
| `npm run lint` | ESLint |
| `npm run build` | Kompilasi produksi dan pemeriksaan TypeScript |
| `npm audit` | Laporan keamanan dependensi npm dari registri online |

| Endpoint | Kegunaan |
| --- | --- |
| `POST /api/info` | JSON `{ url }` untuk mendapatkan video dan format atau entri playlist |
| `POST /api/download` | JSON `{ url, formatId, hasAudio, audioOnly, audioBitrate }` dari pilihan format. Mengembalikan `{ jobId }` dengan HTTP 202 |
| `GET /api/download/progress/[jobId]` | Server-Sent Events dengan kejadian `progress`, `done`, atau `failed` |
| `GET /api/download/file/[jobId]` | Mengambil berkas sekali setelah kejadian `done` |

## Lisensi

MIT. Lihat [LICENSE](LICENSE).

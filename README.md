# YouTube Downloader

[![Status CI untuk main](https://github.com/abiiemmm/yt-downloader/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/abiiemmm/yt-downloader/actions/workflows/ci.yml?query=branch%3Amain)
[![Lisensi MIT](https://img.shields.io/badge/lisensi-MIT-blue)](LICENSE)

Unduh video YouTube sebagai **MP4 dengan suara** atau simpan audionya sebagai **MP3**. Aplikasi berjalan di komputer Anda, dengan antarmuka berbahasa Indonesia, tema terang dan gelap, serta antrean untuk playlist publik.

[Mulai cepat](#mulai-cepat) · [Cara mengunduh](#cara-mengunduh) · [Resolusi video](#memilih-resolusi-video) · [Instalasi lokal](#instalasi-lokal) · [Pemecahan masalah](#pemecahan-masalah) · [CI](#pengujian-dan-ci) · [API](#api)

<p align="center">
  <img src="docs/screenshots/beranda.png" width="720" alt="Beranda YouTube Downloader di desktop dengan kolom tautan, tombol Tempel dan Cek tautan, serta pertanyaan umum">
</p>

## Mulai cepat

Gunakan **Docker Compose** jika Anda ingin menjalankan aplikasi tanpa memasang Node.js, Python, dan FFmpeg satu per satu. Siapkan Git dan Docker dengan Compose, lalu jalankan perintah berikut di terminal.

```sh
git clone https://github.com/abiiemmm/yt-downloader.git
cd yt-downloader
docker compose up --build --wait
```

Buka **[http://127.0.0.1:3000](http://127.0.0.1:3000)** setelah layanan siap. Jika proyek sudah ada di komputer Anda, jalankan perintah terakhir saja dari folder proyek.

| Kebutuhan | Perintah dari folder proyek |
| --- | --- |
| Melihat status layanan | `docker compose ps` |
| Membaca 100 baris log terakhir | `docker compose logs --tail 100` |
| Menghentikan dan menghapus container | `docker compose down` |
| Membangun ulang setelah memperbarui kode | `docker compose up --build --wait` |

> [!IMPORTANT]
> Aplikasi ini ditujukan untuk penggunaan pribadi dan tidak memiliki autentikasi. Pertahankan akses lokal di `127.0.0.1`. Unduh hanya konten milik Anda atau yang diizinkan pemiliknya.

## Cara mengunduh

1. Salin tautan video, Shorts, YouTube Music, atau `youtu.be`. Klik **Tempel** atau tempel langsung ke kolom tautan.
2. Klik **Cek tautan** atau tekan **Enter**. Periksa judul dan durasi video.
3. Pilih **Video MP4** dan resolusi yang tersedia, atau **Audio MP3** dengan kualitas terbaik, 320, 192, atau 128 kbps. Jika perkiraan ukuran melebihi batas, aplikasi menampilkan peringatan dan menonaktifkan tombol unduh. Pilih resolusi atau bitrate yang lebih rendah. Jika ukuran belum tersedia, server tetap memeriksanya selama pemrosesan.
4. Klik **Unduh MP4** atau **Unduh MP3**. Biarkan tab terbuka hingga selesai, lalu cek daftar unduhan di browser.

<p align="center">
  <img src="docs/screenshots/video-4k.png" width="46%" alt="Pilihan Video MP4 di ponsel dalam tema gelap, dengan resolusi 2160p (4K), perkiraan 732,3 MB, dan 60 fps">
  <img src="docs/screenshots/audio-mp3.png" width="46%" alt="Pilihan Audio MP3 di ponsel dalam tema terang dengan kualitas 192 kbps">
</p>

*Gambar pratinjau dalam kedua panel berasal dari [Big Buck Bunny](https://www.youtube.com/watch?v=aqz-KE-bpKQ), © 2008 Blender Foundation / [www.bigbuckbunny.org](https://peach.blender.org/about/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).*

### Memilih resolusi video

Daftar **Resolusi video dengan suara** menampilkan pilihan yang tersedia untuk video tersebut. Bandingkan perkiraan ukuran berkas di samping setiap pilihan. Dimensi piksel dan jumlah bingkai per detik (fps) muncul di bawah daftar jika datanya tersedia.

| Pilihan | Contoh dimensi video horizontal (16:9) |
| --- | --- |
| 4320p (8K) | 7680 × 4320 |
| 2160p (4K) | 3840 × 2160 |
| 1440p (QHD) | 2560 × 1440 |
| 1080p (Full HD) | 1920 × 1080 |
| 720p (HD) | 1280 × 720 |
| 480p (SD) | 854 × 480 |

Untuk Shorts vertikal, aplikasi memakai sisi terpendek sebagai acuan. Misalnya, video 1080 × 1920 dan 1920 × 1080 sama-sama berlabel **1080p (Full HD)**. Label yang sama juga muncul di riwayat unduhan.

### Mengunduh playlist

Gunakan tautan `youtube.com/playlist?list=...` untuk melihat hingga 50 entri pertama. Tautan `youtube.com/watch?v=...&list=...` hanya membuka video yang sedang ditonton.

Centang video, lalu pilih **Terbaik**, target resolusi dari 360p hingga **2160p (4K)**, atau **Audio MP3**. Jika target tidak tersedia, aplikasi memilih resolusi terdekat di bawah target. Jika semua pilihan lebih tinggi, aplikasi memilih resolusi terendah yang tersedia.

Tambahkan pilihan ke antrean dan izinkan beberapa unduhan di browser jika diminta. Aplikasi memeriksa ukuran setiap video saat gilirannya tiba. Jika perkiraannya melebihi batas, antrean menampilkan alasannya dan melanjutkan ke video berikutnya. Jika kuota sementara habis, antrean berlanjut otomatis setelah masa tunggu berakhir.

### Mengatur nama dan lokasi berkas

Buka **Pengaturan** untuk mengubah pola nama berkas. Misalnya, pola `{title} - {resolution}.{ext}` menghasilkan `Liburan - 1920x1080.mp4`. Ekstensi ditambahkan otomatis jika pola belum menyertakannya.

Unduhan satuan dan antrean memakai pengelola unduhan browser. Aplikasi mengirim berkas secara bertahap tanpa menampung seluruh isinya di memori tab. Saat muncul pesan **Berkas dikirim ke browser**, periksa hasil akhirnya di daftar unduhan browser.

Untuk memilih folder sendiri, aktifkan **Pilih lokasi untuk unduhan satuan** di browser yang mendukungnya. Setelah Anda memilih tujuan, aplikasi menulis data langsung ke berkas tersebut selama transfer.

## Instalasi lokal

Untuk mengembangkan aplikasi tanpa Docker, siapkan **Node.js 22.14 atau lebih baru**, npm, FFmpeg, dan FFprobe. Di Linux dan macOS, siapkan juga Python 3 untuk menjalankan yt-dlp.

| Sistem | Perintah instalasi FFmpeg dan FFprobe |
| --- | --- |
| Windows | `winget install Gyan.FFmpeg.Essentials` |
| macOS | `brew install ffmpeg` |
| Debian atau Ubuntu | `sudo apt install ffmpeg` |

Buka terminal baru setelah instalasi. Pastikan `ffmpeg -version` dan `ffprobe -version` bisa dijalankan. Di Windows, kedua berkas `.exe` juga bisa diletakkan di folder `.tools` bersama `yt-dlp.exe`.

Dari folder proyek, jalankan server pengembangan.

```sh
npm ci
npm run dev
```

Buka [http://127.0.0.1:3000](http://127.0.0.1:3000). Untuk menjalankan versi produksi, hentikan server pengembangan dengan **Ctrl+C**, lalu jalankan `npm run build` dan `npm start`.

### Versi dan konfigurasi

| Komponen | Versi yang digunakan proyek |
| --- | --- |
| Next.js dan React | 16.5.3 dan 19.3.1 |
| TypeScript dan Tailwind CSS | 5.9.3 dan 4.3.3 |
| Node.js | 22 untuk CI aplikasi, 24 untuk Docker |
| yt-dlp | [2026.12.12](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) |

Versi paket mengikuti [package-lock.json](package-lock.json). Saat `npm ci`, [skrip instalasi](scripts/setup.mjs) memeriksa SHA-256 yt-dlp sebelum menyimpannya di `.tools`. Jalankan `npm run setup` untuk memeriksa ulang atau memasang kembali versi tersebut. yt-dlp memakai Node.js untuk menjalankan [komponen JavaScript](https://github.com/yt-dlp/yt-dlp/wiki/EJS) yang disertakan dalam rilis resmi.

## Mengatur batas unduhan

Tanpa konfigurasi tambahan, aplikasi menerima berkas hingga **10 GB** dengan waktu pemrosesan hingga **2 jam**. Untuk mengubahnya, tambahkan dua baris berikut ke `.env` di folder proyek dan sesuaikan nilainya. Contoh lengkap ada di [.env.example](.env.example).

```dotenv
MAX_DOWNLOAD_GB=10
DOWNLOAD_TIMEOUT_MINUTES=120
```

Setelah perubahan, jalankan kembali `docker compose up -d --build --wait` atau mulai ulang server Node.js. Buka ulang halaman dan cek tautan untuk melihat batas terbaru. Jika salah satu nilai kosong, di luar rentang, atau bukan bilangan bulat yang valid, server menolak permintaan baru dengan HTTP 503.

| Variabel | Kapan digunakan |
| --- | --- |
| `MAX_DOWNLOAD_GB` | Batas tiap berkas, 1 sampai 100 GB. Satu GB sama dengan 1.000.000.000 byte. |
| `DOWNLOAD_TIMEOUT_MINUTES` | Durasi 1 sampai 360 menit. Pemrosesan di server dan transfer ke browser masing-masing memiliki waktu sebesar nilai ini. |
| `YOUTUBE_DL_PATH` | Isi dengan lokasi absolut yt-dlp tepercaya di `.env.local` jika ingin memakai instalasi sendiri. |
| `YOUTUBE_DL_SKIP_DOWNLOAD` | Atur ke `1` di terminal **sebelum** `npm ci` untuk melewati pengunduhan otomatis. Pastikan yt-dlp tersedia saat aplikasi dijalankan. |
| `TRUST_PROXY_HEADERS` | Aktifkan dengan `true` hanya jika proxy tepercaya menimpa `X-Forwarded-For` dan `X-Real-IP`. Jika tidak, semua pengguna berbagi kuota. |

Docker Compose membaca kedua batas dari `.env`. Untuk opsi lain, atur variabel yang diperlukan di bagian `environment` pada [docker-compose.yml](docker-compose.yml). Jika memakai yt-dlp sendiri, lokasi berkas harus tersedia di dalam container.

## Batas dan privasi

| Batas bawaan | Nilai |
| --- | --- |
| Ukuran berkas akhir | 10 GB per berkas |
| Pemeriksaan tautan | 20 per menit, maksimal 3 bersamaan |
| Permintaan unduhan | 5 per 5 menit, maksimal 2 aktif bersamaan |
| Waktu pemrosesan | 1 menit untuk metadata, 2 jam untuk pemrosesan media, 2 jam untuk transfer |
| Berkas siap yang belum diambil | 15 menit sejak selesai |
| Riwayat di browser | 20 unduhan terakhir |

Server menghubungi YouTube dan browser memuat gambar pratinjau dari `i.ytimg.com`. Tema, pengaturan, dan riwayat tersimpan di browser. Gunakan **Hapus semua** di panel riwayat untuk menghapus daftarnya. Berkas yang sudah tersimpan di perangkat tetap ada.

Server memisahkan setiap unduhan di folder sementara `yt-download-*` dan membersihkannya setelah transfer, kegagalan, atau kedaluwarsa. Streaming menghemat memori tab, tetapi yt-dlp dan FFmpeg tetap memerlukan ruang di server. Saat penggabungan, berkas sumber dan hasil akhir bisa memakai sekitar dua kali ukuran video. Jika server dan browser berada di komputer yang sama, sisakan juga ruang untuk salinan unduhan. Server memeriksa ruang kosong sebelum memulai dan setiap detik selama pemrosesan. Proses dihentikan jika sisa ruang terdeteksi kurang dari 1 GB atau total berkas sementara satu pekerjaan melebihi dua kali batas per berkas. Jika server berhenti mendadak, berkas sementara bisa tertinggal.

Jalankan aplikasi dengan satu proses server. Status unduhan dan kuota tersimpan di memori dan hilang saat server dimulai ulang. Jika perlu akses jarak jauh, gunakan VPN atau proxy dengan autentikasi yang mempertahankan header `Host` dan mendukung Server-Sent Events (SSE). Container berjalan sebagai pengguna non-root.

## Pemecahan masalah

| Gejala | Langkah yang bisa dicoba |
| --- | --- |
| Port 3000 sudah digunakan | Hentikan server lain. Untuk pengembangan, jalankan `npm run dev -- --port 3001` dan buka `http://127.0.0.1:3001`. |
| Tombol **Tempel** gagal | Tempel manual dengan Ctrl+V atau Cmd+V. |
| Video tidak tersedia | Periksa apakah video publik dan dapat diputar tanpa login. Tunggu hingga siaran langsung selesai. |
| MP3 atau video beresolusi tinggi gagal diproses | Periksa FFmpeg, FFprobe, ruang disk, dan ukuran berkas. Coba resolusi lebih rendah. |
| Antrean dijeda atau muncul HTTP 429 | Biarkan tab terbuka. Antrean mencoba lagi secara otomatis sesuai waktu tunggu server. |
| Unduhan selesai tetapi berkas belum ditemukan | Periksa daftar unduhan, folder tujuan, dan izin unduhan otomatis situs di browser. |

## Pengujian dan CI

[Workflow CI](.github/workflows/ci.yml) berjalan pada setiap push dan ketika pull request dibuka, dibuka kembali, atau menerima commit baru. Dua pemeriksaan berjalan paralel di Ubuntu. Jika ada commit baru, CI membatalkan pemeriksaan sebelumnya untuk pemicu dan branch atau PR yang sama.

- **Aplikasi** memasang dependensi sesuai lockfile, menjalankan ESLint dan tes, mengaudit dependensi, lalu membuat build produksi beserta pemeriksaan TypeScript. Temuan audit tingkat tinggi atau kritis menggagalkan pemeriksaan.
- **Docker Compose** memvalidasi konfigurasi, membangun image, memeriksa yt-dlp, FFmpeg, dan FFprobe, lalu menunggu layanan sehat dan menguji halaman utama. CI tidak mengunduh video dari YouTube.

Buka [GitHub Actions](https://github.com/abiiemmm/yt-downloader/actions/workflows/ci.yml) untuk melihat log. Untuk mengulang pemeriksaan aplikasi di komputer lokal, jalankan perintah berikut dari folder proyek setelah `npm ci`.

```sh
npm run lint
npm test
npm audit --audit-level=high
npm run build
```

[Tes regresi](tests/guards.test.mjs) mencakup validasi tautan dan permintaan API, pembatasan permintaan, penamaan berkas, serta pembersihan folder sementara. [Tes resolusi](tests/resolution.test.mjs) memeriksa label kualitas, video vertikal, dan tampilan riwayat audio. [Tes unduhan besar](tests/large-downloads.test.mjs) memeriksa konfigurasi, perkiraan ukuran, batas berkas sementara, nama berkas, transfer bertahap, dan pembersihan setelah transfer.

## API

Kirim permintaan POST dengan `Content-Type: application/json` dan badan maksimal 8 KiB. Gunakan nilai format yang dikembalikan oleh `/api/info`. Jangan bagikan `jobId` karena siapa pun yang memiliki akses ke server dan ID tersebut bisa mengambil berkas.

| Urutan | Endpoint | Masukan atau hasil |
| --- | --- | --- |
| 1 | `POST /api/info` | Kirim `{ "url": "..." }` untuk melihat format video atau entri playlist. |
| 2 | `POST /api/download` | Kirim URL **satu video** beserta `formatId`, `hasAudio`, `audioOnly`, dan `audioBitrate`. `filename` opsional hanya digunakan sebagai saran nama berkas. Respons HTTP 202 berisi `jobId` dan `timeoutMs`. |
| 3 | `GET /api/download/progress/{jobId}` | Ikuti kejadian SSE `progress`, `done`, atau `failed`. |
| 4 | `GET /api/download/file/{jobId}` | Setelah `done`, ambil berkas satu kali sebelum kedaluwarsa. |

Respons `/api/info` untuk video menyertakan `limits.maxBytes` dan `limits.timeoutMs`. Server menentukan batas dari konfigurasi sendiri dan memeriksa ukuran hasil akhir. Untuk memantau transfer melalui SSE, tambahkan `?transfer=1` pada URL progres. Ambil berkas saat menerima `ready`. Server mengirim `sending` saat transfer dimulai dan `done` atau `failed` saat berakhir.

Untuk MP3, gunakan `"audioOnly": true` dan salah satu nilai `audioBitrate` berupa string `"best"`, `"320"`, `"192"`, atau `"128"`. Jika menerima HTTP 429, tunggu sesuai header `Retry-After` sebelum mencoba lagi.

## Lisensi

[MIT](LICENSE).

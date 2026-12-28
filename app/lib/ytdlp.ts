import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

export function executable() {
  return (
    process.env.YOUTUBE_DL_PATH ||
    join(process.cwd(), ".tools", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp")
  );
}

export const commonArgs = [
  "--ignore-config",
  "--no-plugin-dirs",
  "--no-warnings",
  "--no-cache-dir",
  "--js-runtimes",
  "node",
  "--socket-timeout",
  "15",
  "--retries",
  "2",
];

export function downloadError(error: unknown) {
  if (error instanceof Error) {
    if ("code" in error && error.code === "ENOENT")
      return "yt-dlp belum tersedia. Jalankan npm run setup di server.";
    if ("killed" in error && error.killed) return "Waktu pemrosesan habis. Coba lagi.";
    if (error.message === "Download timeout")
      return "Batas waktu unduhan habis. Pilih kualitas yang lebih rendah.";
    if (/ENOSPC|no space left on device|not enough space/i.test(error.message))
      return "Ruang penyimpanan sementara server tidak cukup. Kosongkan ruang lalu coba lagi.";
    if (/larger than max-filesize/i.test(error.message))
      return "Berkas terlalu besar. Pilih kualitas yang lebih rendah.";
    if (/ffmpeg|ffprobe/i.test(error.message))
      return "Proses media gagal. Pastikan FFmpeg dan FFprobe tersedia di server.";
    if (/private video|sign in|not available|unavailable/i.test(error.message))
      return "Video tidak tersedia atau memerlukan login. Coba video publik lain.";
    if (/requested format/i.test(error.message))
      return "Format ini tidak tersedia. Coba kualitas lain.";
  }
  return "Gagal memproses tautan. Periksa koneksi server dan ketersediaan video, lalu coba lagi.";
}

let activeLookups = 0;

export async function readMetadata(url: string, playlist: boolean, signal: AbortSignal) {
  if (activeLookups >= 3) return null;
  activeLookups++;
  try {
    const flags = playlist ? ["--flat-playlist", "--playlist-end", "50"] : ["--no-playlist"];
    const { stdout } = await promisify(execFile)(
      executable(),
      [...commonArgs, "--dump-single-json", ...flags, "--", url],
      { timeout: 60_000, maxBuffer: 16 * 1024 * 1024, windowsHide: true, signal },
    );
    return JSON.parse(stdout);
  } finally {
    activeLookups--;
  }
}

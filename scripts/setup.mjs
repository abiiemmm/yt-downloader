import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const version = "2026.12.12";
const windows = process.platform === "win32";
const filename = windows ? "yt-dlp.exe" : "yt-dlp";
const digest = windows
  ? "4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6"
  : "64dc23fcd1838b1c085d20b4e60c63add7d8847f93348f58f28dc91ddf9a07cf";
const target = join(".tools", filename);
const checksum = (bytes) => createHash("sha256").update(bytes).digest("hex");

if (!process.env.YOUTUBE_DL_PATH && !process.env.YOUTUBE_DL_SKIP_DOWNLOAD) {
  const existing = await readFile(target).catch(() => null);
  if (!existing || checksum(existing) !== digest) {
    const response = await fetch(
      "https://github.com/yt-dlp/yt-dlp/releases/download/" + version + "/" + filename,
      { signal: AbortSignal.timeout(120_000) },
    );
    if (!response.ok) throw new Error("Gagal mengunduh yt-dlp (HTTP " + response.status + ")");
    const bytes = Buffer.from(await response.arrayBuffer());
    if (checksum(bytes) !== digest) throw new Error("Checksum yt-dlp tidak cocok.");
    await mkdir(".tools", { recursive: true });
    await writeFile(target, bytes, { mode: 0o755 });
  }
  console.log("yt-dlp " + version + " siap.");
}

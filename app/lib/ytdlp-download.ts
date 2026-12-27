import { spawn } from "node:child_process";
import { lstat } from "node:fs/promises";
import { join } from "node:path";
import { updateJob } from "@/app/lib/download-jobs";
import { commonArgs, executable } from "@/app/lib/ytdlp";

const PERCENT_RE = /\[download\]\s+([\d.]+)%/;
const POSTPROCESS_RE = /\[(Merger|ExtractAudio|ffmpeg|VideoRemuxer)\]/i;

function runYtDlpWithProgress(jobId: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(executable(), args, {
      windowsHide: true,
      timeout: 12 * 60_000,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderr = "";
    let stdoutBuf = "";

    proc.stdout.on("data", (d: Buffer) => {
      stdoutBuf += d.toString();
      const lines = stdoutBuf.split(/\r|\n/);
      stdoutBuf = lines.pop()?.slice(-2048) || "";
      for (const line of lines) {
        const match = line.match(PERCENT_RE);
        if (match) {
          updateJob(jobId, {
            status: "downloading",
            percent: Math.min(99, Math.round(parseFloat(match[1]))),
          });
        } else if (POSTPROCESS_RE.test(line)) {
          updateJob(jobId, { status: "merging", percent: 99 });
        }
      }
    });

    proc.stderr.on("data", (d: Buffer) => {
      stderr = (stderr + d.toString()).slice(-4096);
    });

    proc.on("error", (err) => {
      reject(err);
    });

    proc.on("close", (code) => {
      if (proc.killed) {
        reject(Object.assign(new Error("Timeout"), { killed: true }));
      } else if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr || `yt-dlp exited with code ${code}`));
      }
    });
  });
}

export type DownloadParams = {
  url: string;
  formatId?: string;
  hasAudio: boolean;
  audioOnly: boolean;
  audioBitrate: "best" | "320" | "192" | "128";
};

export async function runDownloadJob(jobId: string, dir: string, params: DownloadParams) {
  const { url, formatId, audioOnly, hasAudio, audioBitrate } = params;
  const args = [
    ...commonArgs,
    "--newline",
    "--no-playlist",
    "--match-filter",
    "!is_live",
    "--max-filesize",
    "1G",
    "--concurrent-fragments",
    "3",
    "-o",
    join(dir, "media.%(ext)s"),
  ];
  if (audioOnly) {
    args.push(
      "-f",
      "bestaudio/best",
      "--extract-audio",
      "--audio-format",
      "mp3",
      "--audio-quality",
      audioBitrate === "best" ? "0" : audioBitrate + "K",
    );
  } else {
    let format = formatId || "best";
    if (formatId && !hasAudio) {
      format = formatId + "+bestaudio[ext=m4a]/" + formatId + "+bestaudio";
    }
    args.push("-f", format, "--merge-output-format", "mp4", "--remux-video", "mp4");
  }

  updateJob(jobId, { status: "downloading", percent: 0 });
  await runYtDlpWithProgress(jobId, [...args, "--", url]);
  const filePath = join(dir, audioOnly ? "media.mp3" : "media.mp4");
  const file = await lstat(/* turbopackIgnore: true */ filePath).catch(() => null);
  if (!file?.isFile() || file.size === 0) throw new Error("Missing output");
  if (file.size > 1024 ** 3) throw new Error("Larger than max-filesize");
  updateJob(jobId, { status: "done", percent: 100, filePath });
}

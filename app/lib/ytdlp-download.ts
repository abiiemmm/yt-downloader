import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { updateJob } from "@/app/lib/download-jobs";

function findYtDlpPath(): string {
  const candidates = [
    process.env.YOUTUBE_DL_PATH,
    path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp"),
    path.join(process.cwd(), "..", "node_modules", "youtube-dl-exec", "bin", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp"),
    "yt-dlp",
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ p)) return p;
  }
  return "yt-dlp";
}

function cleanupPattern(tmpDir: string, prefix: string) {
  try {
    for (const f of fs.readdirSync(/*turbopackIgnore: true*/ tmpDir)) {
      if (f.startsWith(prefix)) {
        fs.unlinkSync(/*turbopackIgnore: true*/ path.join(tmpDir, f));
      }
    }
  } catch {
    // ignore
  }
}

export function cleanupJobFiles(tmpDir: string, tmpBase: string) {
  cleanupPattern(tmpDir, tmpBase);
  cleanupPattern(tmpDir, `${tmpBase}-fallback`);
}

function findFile(tmpDir: string, prefix: string): string {
  const files = fs.readdirSync(/*turbopackIgnore: true*/ tmpDir).filter((f) => f.startsWith(prefix));
  for (const f of files) {
    const fp = path.join(tmpDir, f);
    if (fs.statSync(/*turbopackIgnore: true*/ fp).size > 0) {
      return fp;
    }
  }
  return "";
}

const PERCENT_RE = /\[download\]\s+([\d.]+)%/;
const POSTPROCESS_RE = /\[(Merger|ExtractAudio|ffmpeg|VideoRemuxer)\]/i;

function runYtDlpWithProgress(jobId: string, ytDlpPath: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ytDlpPath, args, { stdio: ["ignore", "pipe", "pipe"] });

    let stderr = "";
    let stdoutBuf = "";

    proc.stdout.on("data", (d: Buffer) => {
      stdoutBuf += d.toString();
      const lines = stdoutBuf.split(/\r|\n/);
      stdoutBuf = lines.pop() || "";
      for (const line of lines) {
        const match = line.match(PERCENT_RE);
        if (match) {
          updateJob(jobId, { status: "downloading", percent: Math.min(99, Math.round(parseFloat(match[1]))) });
        } else if (POSTPROCESS_RE.test(line)) {
          updateJob(jobId, { status: "merging", percent: 99 });
        }
      }
    });

    proc.stderr.on("data", (d: Buffer) => {
      stderr += d.toString();
    });

    proc.on("error", (err) => {
      reject(new Error(`Failed to start yt-dlp: ${err.message}`));
    });

    proc.on("close", (code) => {
      if (code === 0) {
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
  audioBitrate?: "best" | "320" | "192" | "128";
};

// yt-dlp --audio-quality: 0 = best VBR, or a specific CBR like "192K".
const AUDIO_QUALITY_ARG: Record<NonNullable<DownloadParams["audioBitrate"]>, string> = {
  best: "0",
  "320": "320K",
  "192": "192K",
  "128": "128K",
};

const COMMON_ARGS = [
  "--no-warnings",
  "--newline",
  "--no-playlist",
  "--user-agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  "--no-check-certificates",
  "--concurrent-fragments", "3",
];

export async function runDownloadJob(
  jobId: string,
  tmpDir: string,
  tmpBase: string,
  params: DownloadParams
): Promise<void> {
  const ytDlpPath = findYtDlpPath();
  const outputTemplate = path.join(tmpDir, `${tmpBase}.%(ext)s`);

  let args: string[];
  if (params.audioOnly) {
    args = [
      "-f", "bestaudio/best",
      "-o", outputTemplate,
      ...COMMON_ARGS,
      "--extract-audio",
      "--audio-format", "mp3",
      "--audio-quality", AUDIO_QUALITY_ARG[params.audioBitrate || "best"],
      params.url,
    ];
  } else if (params.hasAudio) {
    // Progressive format: already has audio+video
    const format = params.formatId ? `${params.formatId}/best` : "best";
    args = ["-f", format, "-o", outputTemplate, ...COMMON_ARGS, params.url];
  } else {
    // DASH format: video-only, merged with the best audio track via ffmpeg.
    // Prefer m4a (AAC) audio over YouTube's default Opus pick — Opus-in-MP4
    // is spec-valid but plenty of players (Windows' built-in player, older
    // browsers, TVs) can't decode it, producing a "video plays, no sound"
    // file even though the audio track is genuinely there.
    const format = params.formatId
      ? `${params.formatId}+bestaudio[ext=m4a]/${params.formatId}+bestaudio/best`
      : "best";
    args = [
      "-f", format,
      "-o", outputTemplate,
      ...COMMON_ARGS,
      "--merge-output-format", "mp4",
      "--remux-video", "mp4",
      params.url,
    ];
  }

  updateJob(jobId, { status: "downloading", percent: 0 });
  await runYtDlpWithProgress(jobId, ytDlpPath, args);

  const actualFile = findFile(tmpDir, tmpBase);
  if (!actualFile || !fs.existsSync(/*turbopackIgnore: true*/ actualFile) || fs.statSync(/*turbopackIgnore: true*/ actualFile).size === 0) {
    throw new Error("Download failed - no playable file was created");
  }

  updateJob(jobId, { status: "done", percent: 100, filePath: actualFile });
}

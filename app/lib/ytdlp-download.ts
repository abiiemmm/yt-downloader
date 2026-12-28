import { execFile, spawn, type ChildProcess } from "node:child_process";
import { join } from "node:path";
import { updateJob } from "@/app/lib/download-jobs";
import type { DownloadLimits } from "@/app/lib/types";
import { checkStorage, verifyOutput } from "@/app/lib/download-storage";
import { commonArgs, executable } from "@/app/lib/ytdlp";

const PERCENT_RE = /\[download\]\s+(\d+(?:\.\d+)?)%/;
const POSTPROCESS_RE = /\[(Merger|ExtractAudio|ffmpeg|VideoRemuxer)\]/i;

function stopDownload(proc: ChildProcess) {
  if (!proc.pid || proc.exitCode !== null || proc.signalCode !== null) return;
  if (process.platform === "win32") {
    const taskkill = join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe");
    execFile(
      taskkill,
      ["/PID", String(proc.pid), "/T", "/F"],
      { windowsHide: true, timeout: 5000 },
      (error) => {
        if (error) proc.kill();
      },
    );
    return;
  }
  // On Unix the detached process group includes ffmpeg and fragment helpers.
  try {
    process.kill(-proc.pid, "SIGKILL");
  } catch {
    proc.kill("SIGKILL");
  }
}

function runYtDlpWithProgress(
  jobId: string,
  args: string[],
  dir: string,
  limits: DownloadLimits,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(executable(), args, {
      windowsHide: true,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });

    let failure: Error | undefined;
    let checking = false;
    let closed = false;
    const abort = (error: Error) => {
      if (failure || closed) return;
      failure = error;
      stopDownload(proc);
    };
    const timeout = setTimeout(() => abort(new Error("Download timeout")), limits.timeoutMs);
    const monitor = setInterval(async () => {
      if (checking || failure) return;
      checking = true;
      try {
        await checkStorage(dir, limits.maxBytes);
      } catch (error) {
        abort(error instanceof Error ? error : new Error("Storage check failed"));
      } finally {
        checking = false;
      }
    }, 1000);

    let stderr = "";
    let stdoutBuf = "";
    let oversized = false;

    proc.stdout.on("data", (d: Buffer) => {
      stdoutBuf += d.toString();
      const lines = stdoutBuf.split(/\r|\n/);
      stdoutBuf = lines.pop()?.slice(-2048) || "";
      for (const line of lines) {
        if (/larger than max-filesize/i.test(line)) oversized = true;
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

    proc.once("error", (error) => {
      failure ??= error;
    });
    proc.once("close", (code) => {
      closed = true;
      clearTimeout(timeout);
      clearInterval(monitor);
      if (failure) reject(failure);
      else if (oversized) reject(new Error("Larger than max-filesize"));
      else if (code !== 0) reject(new Error(stderr || "Download failed"));
      else resolve();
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

export async function runDownloadJob(
  jobId: string,
  dir: string,
  limits: DownloadLimits,
  params: DownloadParams,
) {
  const { url, formatId, audioOnly, hasAudio, audioBitrate } = params;
  const args = [
    ...commonArgs,
    "--newline",
    "--no-playlist",
    "--match-filter",
    "!is_live",
    "--max-filesize",
    String(limits.maxBytes),
    "--abort-on-unavailable-fragments",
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

  await checkStorage(dir, limits.maxBytes);
  updateJob(jobId, { status: "downloading", percent: 0 });
  await runYtDlpWithProgress(jobId, [...args, "--", url], dir, limits);
  const filePath = join(dir, audioOnly ? "media.mp3" : "media.mp4");
  await verifyOutput(filePath, limits.maxBytes);
  updateJob(jobId, { status: "done", percent: 100, filePath });
}

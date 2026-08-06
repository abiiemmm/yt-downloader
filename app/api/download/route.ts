import { NextRequest, NextResponse } from "next/server";
import os from "os";
import crypto from "crypto";
import { isValidYouTubeVideoUrl } from "@/app/lib/validate-url";
import { getClientIp, rateLimit } from "@/app/lib/rate-limit";
import { createJob, updateJob } from "@/app/lib/download-jobs";
import { runDownloadJob, cleanupJobFiles } from "@/app/lib/ytdlp-download";

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!rateLimit(`download:${getClientIp(request)}`, 5, 5 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many downloads, please slow down" },
      { status: 429 }
    );
  }

  const { url, formatId, hasAudio, audioOnly, audioBitrate } = await request.json();

  const ALLOWED_BITRATES = new Set(["best", "320", "192", "128"]);
  const safeAudioBitrate = ALLOWED_BITRATES.has(audioBitrate) ? audioBitrate : "best";

  if (!url || !url.trim()) {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }

  if (!isValidYouTubeVideoUrl(url)) {
    return NextResponse.json({ error: "Invalid YouTube URL" }, { status: 400 });
  }

  // formatId feeds straight into yt-dlp's -f selector string; it's never
  // shell-interpreted (spawn runs without shell:true), but it's still
  // untrusted client input, so pin it to yt-dlp's actual selector charset.
  if (formatId !== undefined && !/^[\w./+-]{1,64}$/.test(formatId)) {
    return NextResponse.json({ error: "Invalid format" }, { status: 400 });
  }

  const jobId = crypto.randomUUID();
  const tmpDir = os.tmpdir();
  const tmpBase = `yt-dlp-${Date.now()}-${jobId.slice(0, 8)}`;

  createJob(jobId, tmpDir, tmpBase);

  runDownloadJob(jobId, tmpDir, tmpBase, {
    url,
    formatId,
    hasAudio: hasAudio === true,
    audioOnly: audioOnly === true,
    audioBitrate: safeAudioBitrate,
  }).catch((error) => {
    console.error("Download job error:", error);
    cleanupJobFiles(tmpDir, tmpBase);
    updateJob(jobId, {
      status: "error",
      error: error instanceof Error ? error.message : "Failed to download video",
    });
  });

  return NextResponse.json({ jobId }, { status: 202 });
}

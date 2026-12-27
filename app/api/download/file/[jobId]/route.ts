import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";
import { getJob, deleteJob } from "@/app/lib/download-jobs";
import { failure } from "@/app/lib/request";

// An automatic HEAD request must not consume the single-use file.
export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET" } });
}

export async function GET(request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const job = getJob(jobId);
  if (!job) return failure("Unduhan kedaluwarsa. Silakan unduh ulang.", 410);
  if (job.status !== "done" || !job.filePath || job.streaming) {
    return failure("Berkas belum siap atau sedang dikirim.", 409);
  }

  const path = job.filePath;
  const file = statSync(/* turbopackIgnore: true */ path, { throwIfNoEntry: false });
  if (!file?.isFile()) {
    deleteJob(jobId);
    return failure("Berkas tidak tersedia lagi. Silakan unduh ulang.", 410);
  }
  job.streaming = true;
  const audio = path.endsWith(".mp3");
  const stream = createReadStream(/* turbopackIgnore: true */ path, {
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(30 * 60_000)]),
  });
  stream.once("close", () => deleteJob(jobId));
  const body = Readable.toWeb(stream, { strategy: { highWaterMark: 2 } });
  return new Response(body as ReadableStream, {
    headers: {
      "Content-Type": audio ? "audio/mpeg" : "video/mp4",
      "Content-Disposition": audio
        ? 'attachment; filename="audio.mp3"'
        : 'attachment; filename="video.mp4"',
      "Content-Length": String(file.size),
      "Cache-Control": "private, no-store",
    },
  });
}

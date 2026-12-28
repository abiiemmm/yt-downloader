import { createReadStream, lstatSync } from "node:fs";
import { fileBody } from "@/app/lib/file-body";
import { getJob, updateJob } from "@/app/lib/download-jobs";
import { failure } from "@/app/lib/request";

// An automatic HEAD request must not consume the single-use file.
export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET" } });
}

export async function GET(request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const job = getJob(jobId);
  if (!job) return failure("Unduhan kedaluwarsa. Silakan unduh ulang.", 410);
  if (job.status !== "done" || !job.filePath) {
    return failure("Berkas belum siap atau sedang dikirim.", 409);
  }

  const path = job.filePath;
  const file = lstatSync(/* turbopackIgnore: true */ path, { throwIfNoEntry: false });
  if (!file?.isFile() || !file.size || file.size > job.limits.maxBytes) {
    updateJob(jobId, { status: "error", error: "Berkas tidak tersedia lagi." });
    return failure("Berkas tidak tersedia lagi. Silakan unduh ulang.", 410);
  }
  updateJob(jobId, { status: "sending" });
  const audio = path.endsWith(".mp3");
  const stream = createReadStream(/* turbopackIgnore: true */ path, {
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(job.limits.timeoutMs)]),
  });
  stream.once("close", () => {
    if (stream.readableEnded && stream.bytesRead === file.size) {
      updateJob(jobId, { status: "sent" });
    } else {
      updateJob(jobId, { status: "error", error: "Transfer terputus. Silakan unduh ulang." });
    }
  });
  return new Response(fileBody(stream), {
    headers: {
      "Content-Type": audio ? "audio/mpeg" : "video/mp4",
      "Content-Disposition": job.disposition,
      "Content-Length": String(file.size),
      "Cache-Control": "private, no-store",
    },
  });
}

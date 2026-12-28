import { getDownloadLimits } from "@/app/lib/server-limits";
import { attachmentHeader } from "@/app/lib/save-file";
import { formatIdPattern, parseYouTubeUrl } from "@/app/lib/validate-url";
import { getClientIp, rateLimit } from "@/app/lib/rate-limit";
import { createJob, updateJob } from "@/app/lib/download-jobs";
import { runDownloadJob } from "@/app/lib/ytdlp-download";
import { downloadError } from "@/app/lib/ytdlp";
import { failure, readInput } from "@/app/lib/request";

export async function POST(request: Request) {
  const data = await readInput(request);
  if (data instanceof Response) return data;
  const video = parseYouTubeUrl(data.url);
  if (video?.type !== "video") return failure("Tautan video YouTube tidak valid.", 400);

  const { formatId, filename, hasAudio = false, audioOnly = false, audioBitrate = "best" } = data;
  const validFormat =
    formatId === undefined ||
    (typeof formatId === "string" &&
      (formatIdPattern.test(formatId) || (audioOnly && formatId === "bestaudio/best")));
  if (
    !validFormat ||
    (filename !== undefined && (typeof filename !== "string" || filename.length > 256)) ||
    typeof hasAudio !== "boolean" ||
    typeof audioOnly !== "boolean" ||
    (audioBitrate !== "best" &&
      audioBitrate !== "320" &&
      audioBitrate !== "192" &&
      audioBitrate !== "128")
  ) {
    return failure("Format atau kualitas audio tidak valid.", 400);
  }
  const limits = getDownloadLimits();
  if (!limits) return failure("Konfigurasi batas unduhan di server tidak valid.", 503);
  const wait = rateLimit("download:" + getClientIp(request), 5, 300_000);
  if (wait)
    return failure("Batas unduhan tercapai. Coba lagi dalam " + wait + " detik.", 429, wait);

  const jobId = crypto.randomUUID();
  try {
    const job = createJob(jobId, limits, attachmentHeader(filename, audioOnly));
    if (!job) return failure("Server sibuk. Coba lagi dalam 15 detik.", 429, 15);
    runDownloadJob(jobId, job.dir, limits, {
      url: video.url,
      formatId,
      hasAudio,
      audioOnly,
      audioBitrate,
    }).catch((error) => updateJob(jobId, { status: "error", error: downloadError(error) }));
    return Response.json({ jobId, timeoutMs: limits.timeoutMs }, { status: 202 });
  } catch {
    return failure("Folder sementara tidak tersedia. Periksa ruang penyimpanan server.", 503);
  }
}

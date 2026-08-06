import type { AudioBitrate, DownloadProgress } from "@/app/lib/types";

export class RateLimitError extends Error {}

export type StartDownloadParams = {
  url: string;
  formatId: string;
  hasAudio: boolean;
  audioOnly: boolean;
  audioBitrate: AudioBitrate;
};

/**
 * Starts a download job, follows its SSE progress, and resolves with the
 * finished file as a Blob. Shared by the single-download button and the
 * batch queue processor so both go through the exact same job lifecycle.
 */
export async function downloadToBlob(
  params: StartDownloadParams,
  onProgress?: (progress: DownloadProgress) => void
): Promise<Blob> {
  const startRes = await fetch("/api/download", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const startData = await startRes.json();
  if (!startRes.ok) {
    if (startRes.status === 429) throw new RateLimitError(startData.error || "Too many downloads, please slow down");
    throw new Error(startData.error || "Download failed");
  }
  const jobId: string = startData.jobId;

  await new Promise<void>((resolve, reject) => {
    const source = new EventSource(`/api/download/progress/${jobId}`);

    source.addEventListener("progress", (e) => {
      onProgress?.(JSON.parse((e as MessageEvent).data));
    });

    source.addEventListener("done", () => {
      source.close();
      resolve();
    });

    source.addEventListener("failed", (e) => {
      source.close();
      const payload = JSON.parse((e as MessageEvent).data);
      reject(new Error(payload.message || "Download failed"));
    });

    source.onerror = () => {
      source.close();
      reject(new Error("Lost connection to the server"));
    };
  });

  const fileRes = await fetch(`/api/download/file/${jobId}`);
  if (!fileRes.ok) {
    const data = await fileRes.json().catch(() => ({}));
    throw new Error(data.error || "Download failed");
  }

  return fileRes.blob();
}

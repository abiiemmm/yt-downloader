import type { AudioBitrate, DownloadProgress, InfoResult } from "@/app/lib/types";

export class RateLimitError extends Error {
  retryAfter: number;
  constructor(message: string, seconds: number) {
    super(message);
    this.retryAfter = seconds;
  }
}

export type StartDownloadParams = {
  url: string;
  formatId: string;
  hasAudio: boolean;
  audioOnly: boolean;
  audioBitrate: AudioBitrate;
};

export function errorText(error: unknown) {
  if (error instanceof TypeError || error instanceof SyntaxError)
    return "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.";
  return error instanceof Error ? error.message : "Terjadi kesalahan. Coba lagi.";
}

async function post(path: string, body: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(75_000),
  });
  const data = await res.json();
  if (res.status === 429)
    throw new RateLimitError(data.error, Number(res.headers.get("Retry-After")) || 60);
  if (!res.ok) throw new Error(data.error || "Permintaan gagal. Coba lagi.");
  return data;
}

export function fetchInfo(url: string): Promise<InfoResult> {
  return post("/api/info", { url });
}

export async function downloadFile(
  params: StartDownloadParams,
  onProgress: (progress: DownloadProgress) => void,
): Promise<Response> {
  const { jobId } = await post("/api/download", params);
  await new Promise<void>((resolve, reject) => {
    const source = new EventSource(`/api/download/progress/${jobId}`);
    const timeout = setTimeout(() => {
      source.close();
      reject(new Error("Waktu pemrosesan habis. Coba lagi dengan kualitas lebih rendah."));
    }, 13 * 60_000);
    const close = () => {
      clearTimeout(timeout);
      source.close();
    };

    source.addEventListener("progress", (e) => {
      onProgress(JSON.parse((e as MessageEvent).data));
    });

    source.addEventListener("done", () => {
      close();
      resolve();
    });

    source.addEventListener("failed", (e) => {
      close();
      const payload = JSON.parse((e as MessageEvent).data);
      reject(new Error(payload.message || "Unduhan gagal. Coba lagi."));
    });

    source.onerror = () => {
      close();
      reject(new Error("Koneksi ke server terputus. Coba lagi."));
    };
  });

  onProgress({ status: "saving", percent: 100 });
  const fileRes = await fetch(`/api/download/file/${jobId}`);
  if (!fileRes.ok) {
    const data = await fileRes.json().catch(() => ({}));
    throw new Error(data.error || "Unduhan gagal. Coba lagi.");
  }

  return fileRes;
}

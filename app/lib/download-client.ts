import { startBrowserDownload, streamToFile } from "@/app/lib/save-file";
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
  filename: string;
  formatId: string;
  hasAudio: boolean;
  audioOnly: boolean;
  audioBitrate: AudioBitrate;
};

export function errorText(error: unknown) {
  if (error instanceof DOMException && error.name === "TimeoutError")
    return "Waktu tunggu habis. Periksa koneksi dan coba lagi.";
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
  handle?: FileSystemFileHandle,
): Promise<void> {
  const { jobId, timeoutMs } = await post("/api/download", params);
  if (
    typeof jobId !== "string" ||
    !/^[a-f0-9-]{36}$/.test(jobId) ||
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0
  ) {
    throw new Error("Respons unduhan tidak valid.");
  }
  const fileURL = "/api/download/file/" + jobId;

  await new Promise<void>((resolve, reject) => {
    // Native downloads bypass JS buffering. Keep the queue waiting until
    // the server confirms the browser has consumed the file stream.
    const source = new EventSource(
      "/api/download/progress/" + jobId + (handle ? "" : "?transfer=1"),
    );
    let requested = false;
    let timer: ReturnType<typeof setTimeout>;
    const close = () => {
      clearTimeout(timer);
      source.close();
    };
    const fail = (message: string) => {
      close();
      reject(new Error(message));
    };
    const deadline = (ms: number, message: string) => {
      clearTimeout(timer);
      timer = setTimeout(() => fail(message), ms);
    };
    deadline(timeoutMs + 60_000, "Waktu pemrosesan habis. Coba kualitas lebih rendah.");

    source.addEventListener("progress", (e) => {
      onProgress(JSON.parse((e as MessageEvent).data));
    });
    source.addEventListener("ready", () => {
      if (requested || handle) return;
      requested = true;
      onProgress({ status: "saving", percent: 100 });
      deadline(120_000, "Browser belum memulai unduhan. Periksa izin unduhan otomatis.");
      startBrowserDownload(fileURL, params.filename);
    });
    source.addEventListener("sending", () => {
      deadline(timeoutMs + 60_000, "Waktu transfer habis. Silakan unduh ulang.");
    });
    source.addEventListener("done", () => {
      close();
      resolve();
    });
    source.addEventListener("failed", (e) => {
      const payload = JSON.parse((e as MessageEvent).data);
      fail(payload.message || "Unduhan gagal. Coba lagi.");
    });
    source.onerror = () => fail("Koneksi ke server terputus. Coba lagi.");
  });

  if (handle) {
    onProgress({ status: "saving", percent: 100 });
    await streamToFile(fileURL, handle, timeoutMs);
  }
}

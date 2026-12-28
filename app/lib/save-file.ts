type PickerWindow = Window & {
  showSaveFilePicker?: (options: { suggestedName: string }) => Promise<FileSystemFileHandle>;
};

export function supportsSaveFilePicker(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as PickerWindow).showSaveFilePicker === "function"
  );
}

export function sanitizeFilename(name: string): string {
  const clean = name
    .replace(/[/\\?%*:|"<>\p{Cc}\p{Cf}]/gu, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|[. ]+$/g, "");
  const base = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? "_" + clean : clean;
  let bytes = 0;
  let result = "";
  const encoder = new TextEncoder();
  for (const char of base) {
    bytes += encoder.encode(char).length;
    if (bytes > 220) break;
    result += char;
  }
  return result || "download";
}

export function buildFilename(
  pattern: string,
  tokens: { title: string; resolution: string; ext: string },
): string {
  const values: Record<string, string> = { ...tokens, quality: tokens.resolution };
  const base = pattern.replace(/\{(title|quality|resolution|ext)\}/g, (_, key) => values[key]);
  const name = sanitizeFilename(base || tokens.title);
  return name.toLowerCase().endsWith("." + tokens.ext) ? name : name + "." + tokens.ext;
}

// Must run directly from the user's click while transient activation is present.
export async function chooseFile(filename: string) {
  return (window as PickerWindow).showSaveFilePicker?.({ suggestedName: filename });
}

export function attachmentHeader(filename: string | undefined, audio: boolean) {
  const fallback = audio ? "audio.mp3" : "video.mp4";
  const extension = audio ? ".mp3" : ".mp4";
  // Only an HTTP suggestion. Never use a client-provided name on the server filesystem.
  const base = sanitizeFilename(filename || fallback);
  const name = base.toLowerCase().endsWith(extension) ? base : base + extension;
  const encoded = encodeURIComponent(name.toWellFormed()).replace(
    /['()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export function startBrowserDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.referrerPolicy = "no-referrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function streamToFile(url: string, handle: FileSystemFileHandle, timeoutMs: number) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error("Berkas tidak tersedia. Coba unduh lagi.");
  }
  // pipeTo applies backpressure and aborts the writable on a failed transfer.
  try {
    await response.body.pipeTo(await handle.createWritable());
  } catch {
    if (!response.body.locked) await response.body.cancel().catch(() => {});
    throw new Error("Gagal menyimpan berkas. Periksa ruang kosong dan izin folder tujuan.");
  }
}

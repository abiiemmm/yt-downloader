export type SaveFilePickerOptions = {
  suggestedName: string;
  types?: { description: string; accept: Record<string, string[]> }[];
};

// Chromium-only File System Access API — lets the user pick both folder and filename.
type FileSystemAccessWindow = Window & {
  showSaveFilePicker?: (options: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;
};

export function supportsSaveFilePicker(): boolean {
  return typeof window !== "undefined" && typeof (window as FileSystemAccessWindow).showSaveFilePicker === "function";
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[/\\?%*:|"<>]/g, "-").replace(/\s+/g, " ").trim().slice(0, 200) || "download";
}

export function buildFilename(
  pattern: string,
  tokens: { title: string; resolution: string; ext: string }
): string {
  const base = pattern
    .replaceAll("{title}", tokens.title)
    .replaceAll("{resolution}", tokens.resolution)
    .replaceAll("{quality}", tokens.resolution)
    .replaceAll("{ext}", tokens.ext);
  const sanitized = sanitizeFilename(base || tokens.title);
  return sanitized.toLowerCase().endsWith(`.${tokens.ext.toLowerCase()}`)
    ? sanitized
    : `${sanitized}.${tokens.ext}`;
}

/**
 * Saves a blob to disk. When `useFilePicker` is true and the browser supports
 * it, opens the native Save As dialog so the user can pick the folder too.
 * Falls back to a plain anchor download (browser's default download folder)
 * otherwise, and on picker cancellation does nothing (no error thrown).
 */
export async function saveBlob(blob: Blob, filename: string, useFilePicker: boolean): Promise<void> {
  if (useFilePicker && supportsSaveFilePicker()) {
    try {
      const ext = filename.split(".").pop() || "bin";
      const handle = await (window as FileSystemAccessWindow).showSaveFilePicker!({
        suggestedName: filename,
        types: [{ description: "Download", accept: { [blob.type || "application/octet-stream"]: [`.${ext}`] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      // Picker failed for a non-cancellation reason — fall back to a normal download.
    }
  }

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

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

export async function saveFile(
  response: Response,
  filename: string,
  handle?: FileSystemFileHandle,
) {
  if (!response.body) throw new Error("Berkas kosong. Coba lagi.");
  if (handle) {
    await response.body.pipeTo(await handle.createWritable());
    return;
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

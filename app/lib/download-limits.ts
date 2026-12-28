import type { AudioBitrate, DownloadLimits, VideoFormat } from "./types";

// Keep overrides bounded. Invalid settings must never turn off enforcement.
export function parseDownloadLimits(gb?: string, minutes?: string): DownloadLimits | null {
  const size = gb ?? "10";
  const time = minutes ?? "120";
  if (
    !/^[1-9]\d{0,2}$/.test(size) ||
    Number(size) > 100 ||
    !/^[1-9]\d{0,2}$/.test(time) ||
    Number(time) > 360
  )
    return null;
  return { maxBytes: Number(size) * 1_000_000_000, timeoutMs: Number(time) * 60_000 };
}

export function sizeLabel(bytes: number) {
  const gb = bytes >= 1_000_000_000;
  const amount = bytes / (gb ? 1_000_000_000 : 1_000_000);
  return (
    amount.toLocaleString("id-ID", { maximumFractionDigits: gb ? 2 : 1 }) + (gb ? " GB" : " MB")
  );
}

export function timeLabel(ms: number) {
  const minutes = ms / 60_000;
  return minutes % 60 === 0 ? minutes / 60 + " jam" : minutes + " menit";
}

export function estimateBytes(format: VideoFormat, duration: number, bitrate: AudioBitrate) {
  if (format.isAudioOnly) {
    // VBR has no fixed output size. The source audio size is not the MP3 size.
    return bitrate !== "best" && duration > 0
      ? Math.ceil((duration * Number(bitrate) * 1000) / 8)
      : null;
  }
  return format.hasAudio ? format.filesize : (format.totalFilesize ?? null);
}

export function sizeWarning(
  format: VideoFormat,
  duration: number,
  bitrate: AudioBitrate,
  maxBytes: number,
) {
  const estimate = estimateBytes(format, duration, bitrate);
  const lowerBound = format.isAudioOnly ? 0 : (format.filesize ?? 0);
  const bytes = estimate ?? lowerBound;
  if (bytes <= maxBytes) return "";
  const label = sizeLabel(bytes);
  const limit = sizeLabel(maxBytes);
  return (
    (label === limit
      ? "Perkiraan ukuran melebihi batas "
      : "Perkiraan ukuran " + label + " melebihi batas ") +
    limit +
    ". Pilih kualitas yang lebih rendah."
  );
}

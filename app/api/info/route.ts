import { getDownloadLimits } from "@/app/lib/server-limits";
import { getClientIp, rateLimit } from "@/app/lib/rate-limit";
import { failure, readInput } from "@/app/lib/request";
import { resolutionPixels } from "@/app/lib/resolution";
import { formatIdPattern, parseYouTubeUrl, videoIdPattern } from "@/app/lib/validate-url";
import { downloadError, readMetadata } from "@/app/lib/ytdlp";
import type { VideoFormat } from "@/app/lib/types";

type Format = {
  format_id: string;
  vcodec?: string;
  acodec?: string;
  width?: number;
  height?: number;
  filesize?: number;
  filesize_approx?: number;
  fps?: number;
  ext: string;
};

type Entry = { id: string; title?: string; duration?: number };
const thumbnail = (id: string) => "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
const size = (f: Format) => f.filesize || f.filesize_approx || 0;
const hasSound = (f: Format) => !!f.acodec && f.acodec !== "none";

function mapFormats(formats: Format[]) {
  const audio = formats.filter((f) => f.vcodec === "none" && hasSound(f));
  const track = audio.findLast((f) => f.ext === "m4a") ?? audio.at(-1);
  const videos = new Map<string, VideoFormat>();

  for (const f of formats) {
    if (
      !f.vcodec ||
      f.vcodec === "none" ||
      !f.width ||
      !f.height ||
      !formatIdPattern.test(f.format_id) ||
      (!hasSound(f) && !track)
    )
      continue;
    const resolution = f.width + "x" + f.height;
    const existing = videos.get(resolution);
    if (existing?.hasAudio && !hasSound(f)) continue;
    videos.set(resolution, {
      formatId: f.format_id,
      resolution,
      ext: "mp4",
      hasAudio: hasSound(f),
      fps: f.fps ?? null,
      filesize: size(f) || null,
      totalFilesize: !hasSound(f) && size(f) && track && size(track) ? size(f) + size(track) : null,
    });
  }
  const result = [...videos.values()].sort(
    (a, b) => resolutionPixels(b.resolution) - resolutionPixels(a.resolution),
  );
  if (track || result.length) {
    result.push({
      formatId: "bestaudio/best",
      resolution: "MP3",
      ext: "mp3",
      filesize: null,
      hasAudio: true,
      fps: null,
      isAudioOnly: true,
    });
  }
  return result;
}

export async function POST(request: Request) {
  const data = await readInput(request);
  if (data instanceof Response) return data;
  const source = parseYouTubeUrl(data.url);
  if (!source) return failure("Masukkan tautan video atau playlist YouTube yang valid.", 400);
  const limits = getDownloadLimits();
  if (!limits) return failure("Konfigurasi batas unduhan di server tidak valid.", 503);
  const wait = rateLimit("info:" + getClientIp(request), 20, 60_000);
  if (wait)
    return failure("Terlalu banyak permintaan. Coba lagi dalam " + wait + " detik.", 429, wait);

  try {
    const playlist = source.type === "playlist";
    const info = await readMetadata(source.url, playlist, request.signal);
    if (!info) return failure("Server sibuk. Coba lagi dalam 10 detik.", 429, 10);
    if (playlist) {
      const entries = new Map<string, Entry>();
      for (const entry of (info.entries ?? []) as Entry[]) {
        if (entry && videoIdPattern.test(entry.id)) entries.set(entry.id, entry);
      }
      if (!entries.size) return failure("Playlist kosong atau tidak dapat diakses.", 422);
      return Response.json({
        type: "playlist",
        title: info.title || "Playlist",
        entries: [...entries.values()].map((e) => ({
          id: e.id,
          title: e.title || e.id,
          thumbnail: thumbnail(e.id),
          duration: e.duration || 0,
          url: "https://www.youtube.com/watch?v=" + e.id,
        })),
      });
    }

    if (info.is_live) return failure("Tunggu hingga siaran langsung selesai.", 422);
    const formats = mapFormats(info.formats || []);
    if (!formats.length) return failure("Tidak ada format yang tersedia untuk video ini.", 422);
    return Response.json({
      type: "video",
      limits,
      title: info.title || "Video",
      thumbnail: thumbnail(source.id),
      duration: info.duration || 0,
      formats,
    });
  } catch (error) {
    return failure(downloadError(error), 502);
  }
}

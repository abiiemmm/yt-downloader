import { NextRequest, NextResponse } from "next/server";
import youtubedl, { Payload, Format } from "youtube-dl-exec";
import { isValidYouTubeUrl, isValidYouTubePlaylistUrl } from "@/app/lib/validate-url";
import { getClientIp, rateLimit } from "@/app/lib/rate-limit";

type MappedFormat = {
  formatId: string;
  resolution: string;
  ext: string;
  filesize: number | null;
  totalFilesize?: number | null;
  hasAudio: boolean;
  formatNote: string;
  fps: number | null | undefined;
  isAudioOnly?: boolean;
};

// yt-dlp's flat-playlist JSON isn't covered by youtube-dl-exec's bundled types.
type FlatPlaylistEntry = {
  id: string;
  title?: string;
  duration?: number | null;
  thumbnails?: { url: string }[];
};

type FlatPlaylistResult = {
  title?: string;
  entries?: FlatPlaylistEntry[];
};

const PLAYLIST_ENTRY_LIMIT = 50;

export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`info:${getClientIp(request)}`, 20, 60 * 1000)) {
      return NextResponse.json(
        { error: "Too many requests, please slow down" },
        { status: 429 }
      );
    }

    const { url } = await request.json();

    if (!url || !url.trim()) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    if (!isValidYouTubeUrl(url)) {
      return NextResponse.json({ error: "Invalid YouTube URL" }, { status: 400 });
    }

    if (isValidYouTubePlaylistUrl(url)) {
      const playlist = (await youtubedl(url, {
        dumpSingleJson: true,
        noWarnings: true,
        flatPlaylist: true,
        playlistEnd: PLAYLIST_ENTRY_LIMIT,
      })) as FlatPlaylistResult;

      const entries = (playlist.entries || [])
        .filter((e) => !!e.id)
        .map((e) => ({
          id: e.id,
          title: e.title || e.id,
          thumbnail:
            e.thumbnails?.[e.thumbnails.length - 1]?.url ||
            `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`,
          duration: e.duration || 0,
          url: `https://www.youtube.com/watch?v=${e.id}`,
        }));

      return NextResponse.json({
        type: "playlist",
        title: playlist.title || "Playlist",
        entries,
      });
    }

    const info = (await youtubedl(url, {
      dumpSingleJson: true,
      noWarnings: true,
      noPlaylist: true,
      youtubeSkipDashManifest: true,
    })) as Payload;

    const rawFormats = info.formats || [];

    // Best standalone audio track — used to estimate the merged size of
    // video-only (DASH) formats, and as the source for the audio-only option.
    const bestAudio = rawFormats
      .filter((f: Format) => (!f.vcodec || f.vcodec === "none") && f.acodec && f.acodec !== "none")
      .reduce<Format | null>((best, f) => {
        const size = f.filesize || f.filesize_approx || 0;
        const bestSize = best ? best.filesize || best.filesize_approx || 0 : -1;
        return size > bestSize ? f : best;
      }, null);
    const bestAudioSize = bestAudio ? bestAudio.filesize || bestAudio.filesize_approx || 0 : 0;

    const allFormats: MappedFormat[] = rawFormats
      .filter((f: Format) => f.vcodec && f.vcodec !== "none")
      .map((f: Format) => {
        const hasAudio = !!(f.acodec && f.acodec !== "none");
        const filesize = f.filesize || f.filesize_approx || null;
        return {
          formatId: f.format_id,
          resolution: f.resolution || `${f.width}x${f.height}`,
          ext: f.ext,
          filesize,
          totalFilesize: hasAudio || !filesize || !bestAudioSize ? null : filesize + bestAudioSize,
          hasAudio,
          formatNote: f.format_note || "",
          fps: f.fps,
        };
      })
      .sort((a, b) => {
        const hA = parseInt(a.resolution?.split("x")?.[1] || "0");
        const hB = parseInt(b.resolution?.split("x")?.[1] || "0");
        return hB - hA;
      });

    // Deduplicate by resolution, prefer hasAudio=true
    const seen = new Map<string, MappedFormat>();
    for (const f of allFormats) {
      const key = f.resolution;
      const existing = seen.get(key);
      if (!existing || (!existing.hasAudio && f.hasAudio)) {
        seen.set(key, f);
      }
    }
    const uniqueFormats = Array.from(seen.values());

    if (bestAudio) {
      uniqueFormats.push({
        formatId: "bestaudio/best",
        resolution: "Audio only (MP3)",
        ext: "mp3",
        filesize: bestAudioSize || null,
        hasAudio: true,
        formatNote: "",
        fps: null,
        isAudioOnly: true,
      });
    }

    return NextResponse.json({
      type: "video",
      title: info.title,
      thumbnail: info.thumbnail,
      duration: info.duration,
      formats: uniqueFormats,
    });
  } catch (error) {
    console.error("Info error:", error);
    const message = error instanceof Error ? error.message : "Failed to fetch video info";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

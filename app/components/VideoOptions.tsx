import { estimateBytes, sizeLabel, sizeWarning, timeLabel } from "@/app/lib/download-limits";
import { formatDuration } from "@/app/lib/duration";
import { resolutionLabel } from "@/app/lib/resolution";
import Image from "next/image";
import { useState } from "react";
import { ChevronDown, Download, LoaderCircle, Music, Video } from "lucide-react";
import type { AudioBitrate, DownloadProgress, VideoInfo, VideoFormat } from "@/app/lib/types";

function sizeText(bytes: number | null) {
  if (!bytes) return "";
  return " · ≈ " + sizeLabel(bytes);
}

export default function VideoOptions({
  video,
  progress,
  onDownload,
}: {
  video: VideoInfo;
  progress: DownloadProgress | null;
  onDownload: (format: VideoFormat, bitrate: AudioBitrate) => void;
}) {
  const [audioOnly, setAudioOnly] = useState(!!video.formats[0].isAudioOnly);
  const [selectedId, setSelectedId] = useState("");
  const [bitrate, setBitrate] = useState<AudioBitrate>("best");
  const videos = video.formats.filter((f) => !f.isAudioOnly);
  const audio = video.formats.find((f) => f.isAudioOnly);
  const format =
    audioOnly && audio ? audio : (videos.find((f) => f.formatId === selectedId) ?? videos[0]);
  const percent = progress?.percent ?? 0;
  const { maxBytes, timeoutMs } = video.limits;
  const estimate = estimateBytes(format, video.duration, bitrate);
  const warning = sizeWarning(format, video.duration, bitrate, maxBytes);
  return (
    <section className="panel space-y-5 p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <Image
          width={128}
          height={72}
          src={video.thumbnail}
          alt=""
          className="aspect-video w-24 rounded-lg bg-zinc-200 object-cover sm:w-32"
        />
        <div className="min-w-0">
          <h2 className="line-clamp-3 [overflow-wrap:anywhere] text-sm font-bold sm:text-base">
            {video.title}
          </h2>
          {video.duration > 0 && (
            <p className="muted mt-1 text-sm">{formatDuration(video.duration)}</p>
          )}
        </div>
      </div>
      <fieldset disabled={!!progress} className="min-w-0 space-y-4">
        <legend className="sr-only">Pilih format</legend>
        <div className="grid grid-cols-2 gap-3 text-sm font-bold">
          {!!videos.length && (
            <button
              className="choice flex items-center justify-center gap-2"
              aria-pressed={!audioOnly}
              onClick={() => setAudioOnly(false)}
            >
              <Video size={18} />
              Video MP4
            </button>
          )}
          {audio && (
            <button
              className="choice flex items-center justify-center gap-2"
              aria-pressed={audioOnly}
              onClick={() => setAudioOnly(true)}
            >
              <Music size={18} />
              Audio MP3
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3 text-sm">
          <label htmlFor="download-quality" className="font-semibold">
            {audioOnly ? "Kualitas audio" : "Resolusi video dengan suara"}
          </label>
          <div className="relative">
            <select
              id="download-quality"
              aria-describedby={audioOnly ? undefined : "video-dimensions"}
              className="block w-full min-w-0 appearance-none rounded-xl border border-[var(--line)] bg-[var(--paper)] py-3 pr-9 pl-3 font-semibold max-[360px]:text-[13px]"
              value={audioOnly ? bitrate : format.formatId}
              onChange={(e) =>
                audioOnly
                  ? setBitrate(e.target.value as AudioBitrate)
                  : setSelectedId(e.target.value)
              }
            >
              {audioOnly ? (
                <>
                  <option value="best">Terbaik</option>
                  {["320", "192", "128"].map((b) => (
                    <option value={b} key={b}>
                      {b} kbps
                    </option>
                  ))}
                </>
              ) : (
                videos.map((f) => (
                  <option key={f.formatId} value={f.formatId}>
                    {resolutionLabel(f.resolution)}
                    {sizeText(estimateBytes(f, video.duration, bitrate))}
                  </option>
                ))
              )}
            </select>
            <ChevronDown
              aria-hidden="true"
              size={18}
              className="muted pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
            />
          </div>
          {!audioOnly && (
            <p id="video-dimensions" className="muted text-xs">
              {format.resolution.replace("x", " × ")} piksel
              {format.fps ? ` · ${format.fps} fps` : ""}
            </p>
          )}
        </div>
        <div className="space-y-2 text-xs leading-relaxed">
          {warning ? (
            <p
              role="alert"
              className="accent rounded-xl bg-[var(--tint)] p-3 text-sm font-semibold"
            >
              {warning}
            </p>
          ) : (
            <p className="muted" aria-live="polite">
              {estimate === null
                ? "Ukuran belum diketahui. Server akan memeriksa batas saat memproses berkas. "
                : audioOnly
                  ? "Perkiraan ukuran MP3 " + sizeLabel(estimate) + ". "
                  : ""}
              Maksimal {sizeLabel(maxBytes)} per berkas. Waktu proses hingga {timeLabel(timeoutMs)}.
            </p>
          )}
          <p className="muted">
            Biarkan tab terbuka sampai selesai. Pastikan ruang penyimpanan cukup.
          </p>
        </div>
        <button
          disabled={!!warning}
          aria-live="polite"
          className="primary w-full"
          onClick={() => onDownload(format, bitrate)}
        >
          {progress ? (
            <>
              <LoaderCircle className="animate-spin" size={19} />
              {progress.status === "saving"
                ? "Menyimpan berkas…"
                : progress.status === "merging"
                  ? "Memproses berkas…"
                  : percent
                    ? "Mengunduh " + percent + "%"
                    : "Menyiapkan unduhan…"}
            </>
          ) : (
            <>
              <Download size={19} />
              Unduh {audioOnly ? "MP3" : "MP4"}
            </>
          )}
        </button>
        {progress && (
          <progress
            className="block h-2 w-full"
            aria-label="Progres unduhan"
            max="100"
            value={percent || undefined}
          />
        )}
      </fieldset>
    </section>
  );
}

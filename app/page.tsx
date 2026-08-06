"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, Loader2, Video, AlertCircle, CheckCircle2, Clock, Music } from "lucide-react";
import ThemeToggle from "@/app/components/ThemeToggle";
import SettingsPanel from "@/app/components/SettingsPanel";
import HistoryPanel from "@/app/components/HistoryPanel";
import PlaylistEntries from "@/app/components/PlaylistEntries";
import QueuePanel from "@/app/components/QueuePanel";
import { addHistoryItem, clearHistory, getHistory, removeHistoryItem, type HistoryItem } from "@/app/lib/history";
import { downloadToBlob } from "@/app/lib/download-client";
import { saveBlob, buildFilename } from "@/app/lib/save-file";
import { getSettings } from "@/app/lib/settings";
import { useDownloadQueue } from "@/app/hooks/useDownloadQueue";
import type { AudioBitrate, DownloadProgress, InfoResult } from "@/app/lib/types";

const AUDIO_BITRATES: { value: AudioBitrate; label: string }[] = [
  { value: "best", label: "Best" },
  { value: "320", label: "320 kbps" },
  { value: "192", label: "192 kbps" },
  { value: "128", label: "128 kbps" },
];

export default function Home() {
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const [result, setResult] = useState<InfoResult | null>(null);
  const [selectedFormatId, setSelectedFormatId] = useState<string>("");
  const [selectedHasAudio, setSelectedHasAudio] = useState<boolean>(false);
  const [selectedAudioOnly, setSelectedAudioOnly] = useState<boolean>(false);
  const [audioBitrate, setAudioBitrate] = useState<AudioBitrate>("best");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const refreshHistory = () => setHistory(getHistory());

  const { queue, addToQueue, removeItem: removeQueueItem, clearFinished, paused, pauseReason, resume } =
    useDownloadQueue(refreshHistory);

  useEffect(() => {
    // localStorage isn't available during SSR, so this can only run client-side.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory(getHistory());
  }, []);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatFileSize = (bytes: number | null | undefined) => {
    if (!bytes) return "Unknown";
    const mb = bytes / (1024 * 1024);
    if (mb < 1024) return `${mb.toFixed(1)} MB`;
    return `${(mb / 1024).toFixed(1)} GB`;
  };

  const fetchResolutions = async (targetUrl?: string) => {
    const queryUrl = (targetUrl ?? url).trim();
    if (!queryUrl) return;

    setError("");
    setResult(null);
    setFetching(true);

    try {
      const res = await fetch("/api/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: queryUrl }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch info");

      setUrl(queryUrl);
      setResult(data);

      if (data.type === "video" && data.formats?.length) {
        setSelectedFormatId(data.formats[0].formatId);
        setSelectedHasAudio(data.formats[0].hasAudio);
        setSelectedAudioOnly(!!data.formats[0].isAudioOnly);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setFetching(false);
    }
  };

  const handleDownload = async () => {
    if (!selectedFormatId || !result || result.type !== "video") return;
    setError("");
    setDownloading(true);
    setDownloadProgress({ status: "starting", percent: 0 });

    try {
      const blob = await downloadToBlob(
        {
          url,
          formatId: selectedFormatId,
          hasAudio: selectedHasAudio,
          audioOnly: selectedAudioOnly,
          audioBitrate,
        },
        (progress) => setDownloadProgress(progress)
      );

      const selectedFormat = result.formats.find((f) => f.formatId === selectedFormatId);
      const settings = getSettings();
      const ext = selectedAudioOnly ? "mp3" : "mp4";
      const filename = buildFilename(settings.filenamePattern, {
        title: result.title || "video",
        resolution: selectedFormat?.resolution || "",
        ext,
      });
      await saveBlob(blob, filename, settings.askSaveLocation);

      setHistory(
        addHistoryItem({
          title: result.title,
          thumbnail: result.thumbnail,
          url,
          resolution: selectedFormat?.resolution || "Unknown",
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(false);
      setDownloadProgress(null);
    }
  };

  const progressLabel = () => {
    if (!downloadProgress) return "Downloading...";
    if (downloadProgress.status === "merging") return `Merging... ${downloadProgress.percent}%`;
    if (downloadProgress.percent > 0) return `Downloading... ${downloadProgress.percent}%`;
    return "Starting...";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-950 dark:to-zinc-900 flex flex-col items-center px-4 py-12">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header */}
        <div className="relative text-center space-y-3">
          <div className="absolute right-0 top-0 flex items-center gap-1">
            <SettingsPanel />
            <ThemeToggle />
          </div>
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-600 shadow-lg shadow-red-600/20">
            <Video className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
            YouTube Downloader
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Paste a link, pick a resolution, and download.
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-500">
            Playlist links work too — pick a video from the list.
          </p>
        </div>

        {/* Input */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="w-full px-4 py-3.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all"
            onKeyDown={(e) => e.key === "Enter" && !fetching && fetchResolutions()}
          />

          <button
            onClick={() => fetchResolutions()}
            disabled={fetching || !url.trim()}
            className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-600/25"
          >
            {fetching ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Loading...
              </>
            ) : (
              <>
                <Video className="w-5 h-5" />
                Get Resolutions
              </>
            )}
          </button>

          {error && !result && (
            <div className="flex items-start gap-2 text-red-600 dark:text-red-400 text-sm bg-red-50 dark:bg-red-950/30 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Playlist */}
        {result?.type === "playlist" && (
          <PlaylistEntries
            title={result.title}
            entries={result.entries}
            onSelect={(entryUrl) => fetchResolutions(entryUrl)}
            onAddToQueue={addToQueue}
            loading={fetching}
          />
        )}

        {/* Queue */}
        <QueuePanel
          items={queue}
          paused={paused}
          pauseReason={pauseReason}
          onRemove={removeQueueItem}
          onClearFinished={clearFinished}
          onResume={resume}
        />

        {/* Resolutions */}
        {result?.type === "video" && (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            {/* Thumbnail */}
            <div className="relative">
              {result.thumbnail && (
                <div className="relative aspect-video w-full bg-zinc-200 dark:bg-zinc-800">
                  <Image
                    src={result.thumbnail}
                    alt={result.title}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <h2 className="text-lg font-bold text-white line-clamp-2">{result.title}</h2>
                <div className="flex items-center gap-3 mt-1 text-white/80 text-sm">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDuration(result.duration || 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Format list */}
            <div className="p-5 space-y-3">
              <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                Select Resolution
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {result.formats.map((fmt) => (
                  <button
                    key={fmt.formatId}
                    onClick={() => {
                      setSelectedFormatId(fmt.formatId);
                      setSelectedHasAudio(fmt.hasAudio);
                      setSelectedAudioOnly(!!fmt.isAudioOnly);
                    }}
                    className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all text-left ${
                      selectedFormatId === fmt.formatId
                        ? "border-red-600 bg-red-50 dark:bg-red-950/20"
                        : "border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                        selectedFormatId === fmt.formatId
                          ? "border-red-600 bg-red-600"
                          : "border-zinc-300 dark:border-zinc-600"
                      }`}
                    >
                      {selectedFormatId === fmt.formatId && (
                        <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white flex items-center gap-1">
                        {fmt.isAudioOnly && <Music className="w-3.5 h-3.5 flex-shrink-0" />}
                        {fmt.resolution}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {formatFileSize(fmt.totalFilesize ?? fmt.filesize)}
                        {!fmt.isAudioOnly && (
                          <span className="text-green-600 dark:text-green-400 ml-1">Audio + Video</span>
                        )}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {selectedAudioOnly && (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                    Bitrate
                  </label>
                  <select
                    value={audioBitrate}
                    onChange={(e) => setAudioBitrate(e.target.value as AudioBitrate)}
                    className="text-sm px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                  >
                    {AUDIO_BITRATES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Download button */}
              <button
                onClick={handleDownload}
                disabled={downloading || !selectedFormatId}
                className="w-full py-3.5 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-green-600/25"
              >
                {downloading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {progressLabel()}
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    Download
                  </>
                )}
              </button>

              {downloading && downloadProgress && downloadProgress.percent > 0 && (
                <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-green-600 transition-all duration-300"
                    style={{ width: `${downloadProgress.percent}%` }}
                  />
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 text-red-600 dark:text-red-400 text-sm bg-red-50 dark:bg-red-950/30 p-3 rounded-lg">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* History */}
        <HistoryPanel
          items={history}
          onSelect={(historyUrl) => fetchResolutions(historyUrl)}
          onRemove={(id) => setHistory(removeHistoryItem(id))}
          onClear={() => setHistory(clearHistory())}
        />

        {/* Footer */}
        <p className="text-center text-sm text-zinc-500 dark:text-zinc-500">
          Made with love by kucing pungut
        </p>
      </div>
    </div>
  );
}

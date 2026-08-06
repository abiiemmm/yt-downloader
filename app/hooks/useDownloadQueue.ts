"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioBitrate, BatchQuality, QueueItem } from "@/app/lib/types";
import { downloadToBlob, RateLimitError } from "@/app/lib/download-client";
import { saveBlob, buildFilename } from "@/app/lib/save-file";
import { getSettings } from "@/app/lib/settings";
import { addHistoryItem } from "@/app/lib/history";

type NewQueueEntry = { url: string; title: string; thumbnail: string };

type FormatLike = {
  formatId: string;
  resolution: string;
  hasAudio: boolean;
  isAudioOnly?: boolean;
};

function heightOf(resolution: string): number {
  const h = parseInt(resolution.split("x")[1] || "", 10);
  return Number.isFinite(h) ? h : 0;
}

function pickFormat(formats: FormatLike[], quality: BatchQuality): FormatLike | undefined {
  if (quality === "audio") return formats.find((f) => f.isAudioOnly);

  const videoFormats = formats.filter((f) => !f.isAudioOnly);
  if (videoFormats.length === 0) return undefined;
  if (quality === "best") return videoFormats[0];

  const target = parseInt(quality, 10);
  const atOrBelow = videoFormats.filter((f) => {
    const h = heightOf(f.resolution);
    return h > 0 && h <= target;
  });
  // Formats arrive sorted tallest-first, so the first match is the closest fit at or below target.
  return atOrBelow[0] || videoFormats[videoFormats.length - 1];
}

export function useDownloadQueue(onHistoryChange: () => void) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [paused, setPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const processingRef = useRef(false);

  const updateItem = useCallback((id: string, patch: Partial<QueueItem>) => {
    setQueue((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const addToQueue = useCallback(
    (entries: NewQueueEntry[], quality: BatchQuality, audioBitrate: AudioBitrate) => {
      setQueue((prev) => [
        ...prev,
        ...entries.map(
          (e): QueueItem => ({
            id: crypto.randomUUID(),
            url: e.url,
            title: e.title,
            thumbnail: e.thumbnail,
            quality,
            audioBitrate,
            status: "queued",
            percent: 0,
          })
        ),
      ]);
    },
    []
  );

  const removeItem = useCallback((id: string) => {
    setQueue((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const clearFinished = useCallback(() => {
    setQueue((prev) => prev.filter((it) => it.status !== "done" && it.status !== "error"));
  }, []);

  const resume = useCallback(() => {
    setPaused(false);
    setPauseReason("");
  }, []);

  useEffect(() => {
    if (paused || processingRef.current) return;
    const next = queue.find((it) => it.status === "queued");
    if (!next) return;

    processingRef.current = true;

    (async () => {
      updateItem(next.id, { status: "fetching", percent: 0, error: undefined });
      try {
        const infoRes = await fetch("/api/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: next.url }),
        });
        const info = await infoRes.json();
        if (!infoRes.ok) throw new Error(info.error || "Failed to fetch info");
        if (info.type !== "video") throw new Error("Playlist links can't be queued directly");

        const chosen = pickFormat(info.formats, next.quality);
        if (!chosen) throw new Error("No matching format found");

        const blob = await downloadToBlob(
          {
            url: next.url,
            formatId: chosen.formatId,
            hasAudio: chosen.hasAudio,
            audioOnly: !!chosen.isAudioOnly,
            audioBitrate: next.audioBitrate,
          },
          (progress) =>
            updateItem(next.id, {
              status: progress.status === "merging" ? "merging" : "downloading",
              percent: progress.percent,
            })
        );

        const settings = getSettings();
        const ext = chosen.isAudioOnly ? "mp3" : "mp4";
        const filename = buildFilename(settings.filenamePattern, {
          title: info.title,
          resolution: chosen.resolution,
          ext,
        });
        await saveBlob(blob, filename, settings.askSaveLocation);

        addHistoryItem({
          title: info.title,
          thumbnail: info.thumbnail,
          url: next.url,
          resolution: chosen.resolution,
        });
        onHistoryChange();

        updateItem(next.id, { status: "done", percent: 100 });
      } catch (err) {
        if (err instanceof RateLimitError) {
          setPaused(true);
          setPauseReason(err.message);
          updateItem(next.id, { status: "queued", percent: 0 });
        } else {
          updateItem(next.id, {
            status: "error",
            percent: 0,
            error: err instanceof Error ? err.message : "Failed",
          });
        }
      } finally {
        processingRef.current = false;
      }
    })();
  }, [queue, paused, updateItem, onHistoryChange]);

  return { queue, addToQueue, removeItem, clearFinished, paused, pauseReason, resume };
}

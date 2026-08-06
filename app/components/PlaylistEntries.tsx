"use client";

import { useState } from "react";
import Image from "next/image";
import { Clock, ListPlus, ListVideo } from "lucide-react";
import type { AudioBitrate, BatchQuality, PlaylistEntry } from "@/app/lib/types";

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

const QUALITY_OPTIONS: { value: BatchQuality; label: string }[] = [
  { value: "best", label: "Best" },
  { value: "1080", label: "1080p" },
  { value: "720", label: "720p" },
  { value: "480", label: "480p" },
  { value: "360", label: "360p" },
  { value: "audio", label: "Audio only (MP3)" },
];

const BITRATE_OPTIONS: { value: AudioBitrate; label: string }[] = [
  { value: "best", label: "Best" },
  { value: "320", label: "320 kbps" },
  { value: "192", label: "192 kbps" },
  { value: "128", label: "128 kbps" },
];

export default function PlaylistEntries({
  title,
  entries,
  onSelect,
  onAddToQueue,
  loading,
}: {
  title: string;
  entries: PlaylistEntry[];
  onSelect: (url: string) => void;
  onAddToQueue: (
    entries: { url: string; title: string; thumbnail: string }[],
    quality: BatchQuality,
    audioBitrate: AudioBitrate
  ) => void;
  loading: boolean;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [quality, setQuality] = useState<BatchQuality>("best");
  const [audioBitrate, setAudioBitrate] = useState<AudioBitrate>("best");

  const allSelected = entries.length > 0 && selected.size === entries.length;

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(entries.map((e) => e.id)));
  };

  const handleAddToQueue = () => {
    const chosen = entries.filter((e) => selected.has(e.id));
    if (chosen.length === 0) return;
    onAddToQueue(
      chosen.map((e) => ({ url: e.url, title: e.title, thumbnail: e.thumbnail })),
      quality,
      audioBitrate
    );
    setSelected(new Set());
  };

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      <div className="p-5 pb-3 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
            <ListVideo className="w-3.5 h-3.5" />
            {title}
          </h2>
          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
            Pick a video to choose a resolution, or select several and add them to the queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              className="rounded border-zinc-300 dark:border-zinc-600"
            />
            Select all
          </label>

          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as BatchQuality)}
            className="text-xs px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
          >
            {QUALITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {quality === "audio" && (
            <select
              value={audioBitrate}
              onChange={(e) => setAudioBitrate(e.target.value as AudioBitrate)}
              className="text-xs px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
            >
              {BITRATE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleAddToQueue}
            disabled={selected.size === 0}
            className="ml-auto flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors"
          >
            <ListPlus className="w-3.5 h-3.5" />
            Add {selected.size > 0 ? selected.size : ""} to Queue
          </button>
        </div>
      </div>
      <ul className="max-h-96 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center gap-2 pr-3">
            <input
              type="checkbox"
              checked={selected.has(entry.id)}
              onChange={() => toggle(entry.id)}
              onClick={(e) => e.stopPropagation()}
              className="ml-3 flex-shrink-0 rounded border-zinc-300 dark:border-zinc-600"
            />
            <button
              disabled={loading}
              onClick={() => onSelect(entry.url)}
              className="flex-1 min-w-0 flex items-center gap-3 p-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors disabled:opacity-50"
            >
              <div className="relative w-24 aspect-video flex-shrink-0 bg-zinc-200 dark:bg-zinc-800 rounded-md overflow-hidden">
                <Image src={entry.thumbnail} alt="" fill unoptimized className="object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-900 dark:text-white line-clamp-2">
                  {entry.title}
                </p>
                {entry.duration > 0 && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1 mt-1">
                    <Clock className="w-3 h-3" />
                    {formatDuration(entry.duration)}
                  </p>
                )}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

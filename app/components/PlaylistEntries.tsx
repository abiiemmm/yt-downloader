"use client";

import { useState } from "react";
import Image from "next/image";
import { Clock, ListPlus, ListVideo } from "lucide-react";
import type { AudioBitrate, BatchQuality, PlaylistEntry } from "@/app/lib/types";

import { formatDuration } from "@/app/lib/duration";
import { qualityLabel } from "@/app/lib/resolution";

const QUALITY_OPTIONS: { value: BatchQuality; label: string }[] = [
  { value: "best", label: "Terbaik" },
  ...(["2160", "1440", "1080", "720", "480", "360"] as const).map((value) => ({
    value,
    label: qualityLabel(Number(value)),
  })),
  { value: "audio", label: "Audio MP3" },
];

const BITRATE_OPTIONS: { value: AudioBitrate; label: string }[] = [
  { value: "best", label: "Terbaik" },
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
    audioBitrate: AudioBitrate,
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
      audioBitrate,
    );
    setSelected(new Set());
  };

  return (
    <div className="panel overflow-hidden">
      <div className="p-5 pb-3 space-y-3">
        <div>
          <h2 className="text-base font-bold break-all flex items-center gap-1.5">
            <ListVideo className="w-3.5 h-3.5" />
            {title}
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Buka satu video atau centang beberapa untuk diunduh berurutan. Maksimal 50 video.
            Antrean memakai folder unduhan browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              className="size-4 rounded border-zinc-300 dark:border-zinc-600"
            />
            Pilih semua
          </label>

          <select
            aria-label="Kualitas video antrean"
            value={quality}
            onChange={(e) => setQuality(e.target.value as BatchQuality)}
            className="text-sm px-2 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
          >
            {QUALITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {quality === "audio" && (
            <select
              aria-label="Bitrate MP3"
              value={audioBitrate}
              onChange={(e) => setAudioBitrate(e.target.value as AudioBitrate)}
              className="text-sm px-2 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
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
            className="ml-auto w-full sm:w-auto justify-center flex items-center gap-1.5 text-sm font-semibold px-3 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors"
          >
            <ListPlus className="w-3.5 h-3.5" />
            Tambahkan {selected.size || ""} ke antrean
          </button>
        </div>
      </div>
      <ul className="max-h-96 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center gap-2 pr-3">
            <input
              type="checkbox"
              aria-label={"Pilih " + entry.title}
              checked={selected.has(entry.id)}
              onChange={() => toggle(entry.id)}
              onClick={(e) => e.stopPropagation()}
              className="ml-3 flex-shrink-0 size-4 rounded border-zinc-300 dark:border-zinc-600"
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
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-1 mt-1">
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

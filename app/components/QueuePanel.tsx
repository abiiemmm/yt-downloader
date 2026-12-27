"use client";

import Image from "next/image";
import { AlertCircle, CheckCircle2, ListChecks, Loader2, X } from "lucide-react";
import type { QueueItem } from "@/app/lib/types";

function statusLabel(item: QueueItem): string {
  switch (item.status) {
    case "queued":
      return "Menunggu";
    case "fetching":
      return "Memeriksa video…";
    case "downloading":
      return item.percent > 0 ? `Mengunduh… ${item.percent}%` : "Menyiapkan…";
    case "merging":
      return `Memproses… ${item.percent}%`;
    case "saving":
      return "Menyimpan berkas…";
    case "done":
      return "Dikirim ke browser";
    case "error":
      return item.error || "Gagal";
  }
}

export default function QueuePanel({
  items,
  paused,
  pauseReason,
  onRemove,
  onClearFinished,
  onResume,
}: {
  items: QueueItem[];
  paused: boolean;
  pauseReason: string;
  onRemove: (id: string) => void;
  onClearFinished: () => void;
  onResume: () => void;
}) {
  if (items.length === 0) return null;

  const hasFinished = items.some((it) => it.status === "done" || it.status === "error");

  return (
    <div className="panel p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold flex items-center gap-1.5">
          <ListChecks className="w-3.5 h-3.5" />
          Antrean unduhan
        </h3>
        {hasFinished && (
          <button
            onClick={onClearFinished}
            className="text-sm py-2 text-zinc-600 dark:text-zinc-400 hover:text-red-500 transition-colors"
          >
            Bersihkan
          </button>
        )}
      </div>

      {paused && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-amber-700 dark:text-amber-400 text-sm bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg">
          <span className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {pauseReason} Antrean akan dilanjutkan otomatis.
          </span>
          <button
            onClick={onResume}
            className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white transition-colors"
          >
            Lanjutkan
          </button>
        </div>
      )}

      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2 group">
            <div className="flex-1 min-w-0 flex items-center gap-2 p-2 rounded-lg">
              {item.thumbnail && (
                <Image
                  src={item.thumbnail}
                  alt=""
                  width={48}
                  height={32}
                  unoptimized
                  className="w-12 h-8 object-cover rounded flex-shrink-0"
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-zinc-800 dark:text-zinc-200 truncate">
                  {item.title}
                </span>
                <span
                  className={`flex items-center gap-1 text-xs ${
                    item.status === "error"
                      ? "text-red-500 dark:text-red-400"
                      : item.status === "done"
                        ? "text-green-600 dark:text-green-400"
                        : "text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {(item.status === "fetching" ||
                    item.status === "downloading" ||
                    item.status === "merging") && <Loader2 className="w-3 h-3 animate-spin" />}
                  {item.status === "done" && <CheckCircle2 className="w-3 h-3" />}
                  {item.status === "error" && <AlertCircle className="w-3 h-3" />}
                  {statusLabel(item)}
                </span>
                {(item.status === "downloading" || item.status === "merging") && (
                  <span className="block w-full h-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden mt-1">
                    <span
                      className="block h-full bg-red-600 transition-all duration-300"
                      style={{ width: `${item.percent}%` }}
                    />
                  </span>
                )}
              </span>
            </div>
            {["queued", "error", "done"].includes(item.status) && (
              <button
                onClick={() => onRemove(item.id)}
                aria-label={"Hapus dari antrean " + item.title}
                className="p-3 text-zinc-500 dark:text-zinc-400 hover:text-red-500 transition-all flex-shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

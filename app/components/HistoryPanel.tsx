"use client";

import Image from "next/image";
import { Clock, X } from "lucide-react";
import type { HistoryItem } from "@/app/lib/history";
import { resolutionLabel } from "@/app/lib/resolution";

export default function HistoryPanel({
  items,
  disabled,
  onSelect,
  onRemove,
  onClear,
}: {
  items: HistoryItem[];
  disabled: boolean;
  onSelect: (url: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="panel p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          Riwayat unduhan
        </h3>
        <button
          onClick={() => {
            if (window.confirm("Hapus semua riwayat unduhan dari browser ini?")) onClear();
          }}
          className="text-sm py-2 text-zinc-600 dark:text-zinc-400 hover:text-red-500 transition-colors"
        >
          Hapus semua
        </button>
      </div>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2 group">
            <button
              disabled={disabled}
              onClick={() => onSelect(item.url)}
              className="flex-1 min-w-0 flex items-center gap-2 text-left p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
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
                <span className="block text-xs text-zinc-600 dark:text-zinc-400">
                  {resolutionLabel(item.resolution)}
                </span>
              </span>
            </button>
            <button
              onClick={() => onRemove(item.id)}
              aria-label={"Hapus dari riwayat " + item.title}
              className="p-3 text-zinc-500 dark:text-zinc-400 hover:text-red-500 transition-all flex-shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

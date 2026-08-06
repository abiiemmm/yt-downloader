"use client";

import Image from "next/image";
import { Clock, X } from "lucide-react";
import type { HistoryItem } from "@/app/lib/history";

export default function HistoryPanel({
  items,
  onSelect,
  onRemove,
  onClear,
}: {
  items: HistoryItem[];
  onSelect: (url: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          Recent Downloads
        </h3>
        <button
          onClick={onClear}
          className="text-xs text-zinc-400 hover:text-red-500 transition-colors"
        >
          Clear all
        </button>
      </div>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2 group">
            <button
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
                <span className="block text-xs text-zinc-500 dark:text-zinc-500">
                  {item.resolution}
                </span>
              </span>
            </button>
            <button
              onClick={() => onRemove(item.id)}
              aria-label="Remove from history"
              className="opacity-0 group-hover:opacity-100 p-1.5 text-zinc-400 hover:text-red-500 transition-all flex-shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type HistoryItem = {
  id: string;
  title: string;
  thumbnail: string;
  url: string;
  resolution: string;
  downloadedAt: number;
};

const STORAGE_KEY = "yt-downloader-history";
const MAX_ITEMS = 20;

export function getHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

function save(items: HistoryItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function addHistoryItem(item: Omit<HistoryItem, "id" | "downloadedAt">): HistoryItem[] {
  const entry: HistoryItem = { ...item, id: crypto.randomUUID(), downloadedAt: Date.now() };
  const next = [
    entry,
    ...getHistory().filter((h) => !(h.url === item.url && h.resolution === item.resolution)),
  ].slice(0, MAX_ITEMS);
  save(next);
  return next;
}

export function removeHistoryItem(id: string): HistoryItem[] {
  const next = getHistory().filter((h) => h.id !== id);
  save(next);
  return next;
}

export function clearHistory(): HistoryItem[] {
  localStorage.removeItem(STORAGE_KEY);
  return [];
}

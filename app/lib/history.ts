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
    const items = raw && JSON.parse(raw);
    if (!Array.isArray(items)) return [];
    return items
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.url === "string" &&
          typeof item.resolution === "string" &&
          typeof item.thumbnail === "string" &&
          item.thumbnail.startsWith("https://i.ytimg.com/"),
      )
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

function save(items: HistoryItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // A blocked or full browser store must not fail a download.
  }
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
  save([]);
  return [];
}

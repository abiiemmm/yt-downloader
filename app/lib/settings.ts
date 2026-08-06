export type Settings = {
  filenamePattern: string;
  askSaveLocation: boolean;
};

const STORAGE_KEY = "yt-downloader-settings";
export const DEFAULT_FILENAME_PATTERN = "{title}";

const DEFAULTS: Settings = {
  filenamePattern: DEFAULT_FILENAME_PATTERN,
  askSaveLocation: false,
};

export function getSettings(): Settings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

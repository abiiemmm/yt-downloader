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
    const settings = raw && JSON.parse(raw);
    return {
      filenamePattern:
        typeof settings?.filenamePattern === "string" && settings.filenamePattern.trim()
          ? settings.filenamePattern.slice(0, 120)
          : DEFAULT_FILENAME_PATTERN,
      askSaveLocation: settings?.askSaveLocation === true,
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: Settings): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Settings2 } from "lucide-react";
import { getSettings, saveSettings, DEFAULT_FILENAME_PATTERN } from "@/app/lib/settings";
import { supportsSaveFilePicker } from "@/app/lib/save-file";

export default function SettingsPanel() {
  const [open, setOpen] = useState(false);
  const [pattern, setPattern] = useState(DEFAULT_FILENAME_PATTERN);
  const [askSaveLocation, setAskSaveLocation] = useState(false);
  const [pickerSupported, setPickerSupported] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // localStorage/window feature detection isn't available during SSR, so this can only run client-side.
    /* eslint-disable react-hooks/set-state-in-effect */
    const settings = getSettings();
    setPattern(settings.filenamePattern);
    setAskSaveLocation(settings.askSaveLocation);
    setPickerSupported(supportsSaveFilePicker());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const updatePattern = (value: string) => {
    setPattern(value);
    saveSettings({ filenamePattern: value || DEFAULT_FILENAME_PATTERN, askSaveLocation });
  };

  const updateAskSaveLocation = (value: boolean) => {
    setAskSaveLocation(value);
    saveSettings({ filenamePattern: pattern, askSaveLocation: value });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Download settings"
        className="p-2.5 rounded-full text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
      >
        <Settings2 className="w-5 h-5" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-zinc-900 rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 z-10 text-left">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
              Filename pattern
            </label>
            <input
              type="text"
              value={pattern}
              onChange={(e) => updatePattern(e.target.value)}
              placeholder={DEFAULT_FILENAME_PATTERN}
              className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-1">
              Tokens: {"{title}"} {"{resolution}"} {"{ext}"}
            </p>
          </div>

          {pickerSupported && (
            <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={askSaveLocation}
                onChange={(e) => updateAskSaveLocation(e.target.checked)}
                className="rounded border-zinc-300 dark:border-zinc-600"
              />
              Ask where to save each file
            </label>
          )}
        </div>
      )}
    </div>
  );
}

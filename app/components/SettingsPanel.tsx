"use client";

import { useRef, useState } from "react";
import { Settings2, X } from "lucide-react";
import { getSettings, saveSettings, DEFAULT_FILENAME_PATTERN } from "@/app/lib/settings";
import { buildFilename, supportsSaveFilePicker } from "@/app/lib/save-file";

export default function SettingsPanel() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pattern, setPattern] = useState("");
  const [ask, setAsk] = useState(false);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState(false);

  function open() {
    const settings = getSettings();
    setPattern(settings.filenamePattern);
    setAsk(settings.askSaveLocation);
    setPicker(supportsSaveFilePicker());
    setError(false);
    dialog.current?.showModal();
  }

  const filenamePattern = pattern.trim() || DEFAULT_FILENAME_PATTERN;
  return (
    <>
      <button className="icon" onClick={open} aria-label="Pengaturan" title="Pengaturan">
        <Settings2 />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="settings-title"
        className="panel m-auto w-[min(92vw,26rem)] p-6 text-inherit backdrop:bg-black/40"
      >
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (saveSettings({ filenamePattern, askSaveLocation: ask })) dialog.current?.close();
            else setError(true);
          }}
        >
          <div className="flex items-center justify-between">
            <h2 id="settings-title" className="text-lg font-bold">
              Pengaturan unduhan
            </h2>
            <button
              type="button"
              className="icon"
              aria-label="Tutup"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="space-y-2 text-sm">
            <label htmlFor="pattern" className="font-semibold">
              Pola nama berkas
            </label>
            <input
              id="pattern"
              className="my-2 w-full rounded-xl border border-zinc-300 px-3 py-3 dark:border-zinc-700"
              maxLength={120}
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder={DEFAULT_FILENAME_PATTERN}
            />
            <p className="muted">Gunakan {"{title}, {resolution}, {ext}"}.</p>
            <p className="break-all">
              Contoh{" "}
              <strong>
                {buildFilename(filenamePattern, {
                  title: "Liburan",
                  resolution: "1920x1080",
                  ext: "mp4",
                })}
              </strong>
            </p>
          </div>
          {picker && (
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-5"
                checked={ask}
                onChange={(e) => setAsk(e.target.checked)}
              />
              Pilih lokasi untuk unduhan satuan
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-500">
              Aktifkan penyimpanan browser untuk menyimpan pengaturan.
            </p>
          )}
          <button className="primary w-full">Simpan pengaturan</button>
        </form>
      </dialog>
    </>
  );
}

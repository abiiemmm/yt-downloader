"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Download,
  Link2,
  ListVideo,
  LoaderCircle,
  Music,
  Video,
  X,
} from "lucide-react";
import HistoryPanel from "@/app/components/HistoryPanel";
import MediaArt from "@/app/components/MediaArt";
import PlaylistEntries from "@/app/components/PlaylistEntries";
import QueuePanel from "@/app/components/QueuePanel";
import SettingsPanel from "@/app/components/SettingsPanel";
import ThemeToggle from "@/app/components/ThemeToggle";
import VideoOptions from "@/app/components/VideoOptions";
import { useDownloadQueue } from "@/app/hooks/useDownloadQueue";
import { downloadFile, errorText, fetchInfo } from "@/app/lib/download-client";
import {
  addHistoryItem,
  clearHistory,
  getHistory,
  removeHistoryItem,
  type HistoryItem,
} from "@/app/lib/history";
import { buildFilename, chooseFile } from "@/app/lib/save-file";
import { sizeWarning } from "@/app/lib/download-limits";
import { getSettings } from "@/app/lib/settings";
import type { AudioBitrate, DownloadProgress, InfoResult, VideoFormat } from "@/app/lib/types";
import { parseYouTubeUrl } from "@/app/lib/validate-url";

const help = [
  [
    "Bagaimana cara mengunduh audio saja?",
    "Tempel tautan video, klik Cek tautan, lalu pilih Audio MP3. Pilih kualitas audio dan tekan Unduh MP3.",
  ],
  [
    "Bisakah saya mengunduh beberapa video sekaligus?",
    "Gunakan tautan playlist YouTube. Centang video yang diinginkan lalu tambahkan ke antrean. Biarkan tab ini terbuka dan izinkan beberapa unduhan di browser.",
  ],
  [
    "Di mana berkas disimpan?",
    "Cek folder Unduhan atau daftar unduhan di browser. Jika didukung, buka Pengaturan untuk memilih lokasi saat mengunduh satu berkas.",
  ],
];

export default function Home() {
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [result, setResult] = useState<InfoResult | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const busy = fetching || !!progress;
  const { queue, addToQueue, removeItem, clearFinished, paused, pauseReason, resume } =
    useDownloadQueue(() => setHistory(getHistory()));

  useEffect(() => {
    // Browser storage is only available after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory(getHistory());
  }, []);

  function edit(value: string) {
    setUrl(value);
    setError("");
    setSuccess("");
    setResult(null);
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (input.current?.disabled || input.current?.value) return;
      edit(text.trim());
    } catch {
      setError("Akses papan klip diblokir. Tempel tautan secara manual di kolom di atas.");
    }
    input.current?.focus();
  }

  async function lookup(value: string) {
    if (busy) return;
    edit(value.trim());
    const source = parseYouTubeUrl(value);
    if (!source) {
      setError("Masukkan tautan video, Shorts, atau playlist dari YouTube.");
      input.current?.focus();
      return;
    }
    input.current?.blur();
    setFetching(true);
    window.scrollTo({ top: 0 });
    try {
      setResult(await fetchInfo(source.url));
      setUrl(source.url);
      if (input.current) input.current.scrollLeft = 0;
    } catch (e) {
      setError(errorText(e));
    } finally {
      setFetching(false);
    }
  }

  async function download(format: VideoFormat, audioBitrate: AudioBitrate) {
    if (busy || result?.type !== "video") return;
    setError("");
    setSuccess("");
    const warning = sizeWarning(format, result.duration, audioBitrate, result.limits.maxBytes);
    if (warning) {
      setError(warning);
      return;
    }
    setProgress({ status: "starting", percent: 0 });
    try {
      const settings = getSettings();
      const { title, thumbnail } = result;
      const { formatId, resolution, hasAudio, ext } = format;
      const filename = buildFilename(settings.filenamePattern, { title, resolution, ext });
      const handle = settings.askSaveLocation ? await chooseFile(filename) : undefined;
      await downloadFile(
        {
          url,
          filename,
          formatId,
          hasAudio,
          audioOnly: !!format.isAudioOnly,
          audioBitrate,
        },
        setProgress,
        handle,
      );
      setHistory(addHistoryItem({ title, thumbnail, url, resolution }));
      setSuccess(
        handle
          ? "Berkas berhasil disimpan."
          : "Berkas dikirim ke browser. Cek daftar unduhan Anda.",
      );
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError(errorText(e));
    } finally {
      setProgress(null);
    }
  }

  const compact = !!result || queue.length > 0;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-[var(--line)] bg-[var(--paper)]">
        <div className="mx-auto flex h-17 max-w-6xl items-center justify-between px-4 sm:h-20 sm:px-8">
          <div className="flex items-center gap-2.5 text-[15px] font-extrabold tracking-tight sm:text-lg">
            <span className="grid size-9 place-items-center rounded-xl bg-[#de1532] text-white">
              <Download size={21} strokeWidth={2.6} />
            </span>
            YouTube Downloader
          </div>
          <div className="flex items-center sm:gap-1">
            <SettingsPanel />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[768px] flex-1 px-4 pb-12 sm:px-7">
        <div className={compact ? "pt-8" : "pt-9 sm:pt-[clamp(2rem,7vh,5.75rem)]"}>
          {!compact && <MediaArt />}
          <h1
            className={
              compact
                ? "sr-only"
                : "mt-4 text-center text-[clamp(1.75rem,6vw,3.25rem)] leading-tight font-extrabold tracking-[-0.05em]"
            }
          >
            Unduh dari <span className="accent">YouTube</span>
          </h1>
          {!compact && (
            <p className="muted mx-auto mt-3 max-w-md text-center text-[15px] leading-relaxed sm:text-base">
              Simpan video atau audio dari tautan YouTube.
            </p>
          )}
        </div>

        <form
          className={
            "panel search flex flex-col gap-2 p-2.5 sm:flex-row " + (compact ? "" : "mt-8")
          }
          onSubmit={(e) => {
            e.preventDefault();
            lookup(url);
          }}
        >
          <div className="flex min-h-13 min-w-0 flex-1 items-center gap-2 px-2 sm:gap-3 sm:pl-3">
            <Link2 className="muted shrink-0" size={22} />
            <input
              ref={input}
              aria-label="Tautan YouTube"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              maxLength={2048}
              value={url}
              disabled={busy}
              onChange={(e) => edit(e.target.value)}
              placeholder="Tempel tautan YouTube"
              className="h-12 min-w-0 flex-1 text-base outline-none! placeholder:text-[var(--muted)] sm:text-[15px]"
            />
            {url ? (
              <button
                type="button"
                className="icon"
                aria-label="Hapus tautan"
                disabled={busy}
                onClick={() => {
                  edit("");
                  input.current?.focus();
                }}
              >
                <X />
              </button>
            ) : (
              <button
                type="button"
                onClick={paste}
                disabled={busy}
                className="muted flex min-h-10 items-center gap-2 rounded-lg bg-[var(--bg)] px-3 text-sm font-semibold hover:text-[var(--red)]"
                aria-label="Tempel"
              >
                <Clipboard size={16} />
                <span className="hidden min-[440px]:inline">Tempel</span>
              </button>
            )}
          </div>
          <button className="primary" disabled={busy}>
            {fetching ? (
              <>
                <LoaderCircle className="animate-spin" size={18} />
                Memeriksa…
              </>
            ) : (
              <>
                Cek tautan <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
        {!compact && !error && (
          <div className="muted mt-6 flex justify-center gap-5 text-xs font-medium sm:gap-8 sm:text-sm">
            <span className="flex items-center gap-1.5">
              <Video size={17} />
              Video MP4
            </span>
            <span className="flex items-center gap-1.5">
              <Music size={16} />
              Audio MP3
            </span>
            <span className="flex items-center gap-1.5">
              <ListVideo size={18} />
              Playlist
            </span>
          </div>
        )}

        <div className="mt-5 space-y-5">
          {result?.type === "video" && (
            <VideoOptions video={result} progress={progress} onDownload={download} />
          )}
          {error && (
            <p role="alert" className="accent rounded-xl bg-[var(--tint)] p-4 text-sm font-medium">
              {error}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"
            >
              <CheckCircle2 size={18} />
              {success}
            </p>
          )}
          {result?.type === "playlist" && (
            <PlaylistEntries
              title={result.title}
              entries={result.entries}
              onSelect={lookup}
              onAddToQueue={addToQueue}
              loading={busy}
            />
          )}
          <QueuePanel
            items={queue}
            paused={paused}
            pauseReason={pauseReason}
            onRemove={removeItem}
            onClearFinished={clearFinished}
            onResume={resume}
          />
          <HistoryPanel
            items={history}
            disabled={busy}
            onSelect={lookup}
            onRemove={(id) => setHistory(removeHistoryItem(id))}
            onClear={() => setHistory(clearHistory())}
          />
        </div>

        {!compact && (
          <section className="mx-auto mt-14 max-w-[620px] sm:mt-18">
            <h2 className="mb-2 text-lg font-bold tracking-tight">Pertanyaan umum</h2>
            {help.map(([question, answer]) => (
              <details key={question} className="border-b border-[var(--line)] text-sm">
                <summary className="flex items-center justify-between gap-3 py-4 font-semibold">
                  {question}
                  <ChevronDown size={18} className="muted shrink-0" />
                </summary>
                <p className="muted pb-4 leading-relaxed">{answer}</p>
              </details>
            ))}
          </section>
        )}
      </main>
      <footer className="muted px-6 pb-6 text-center text-xs leading-relaxed">
        Unduh hanya konten milik Anda atau yang diizinkan pemiliknya.
        <span className="mt-1 block">Dibuat oleh kucing pungut</span>
      </footer>
    </div>
  );
}

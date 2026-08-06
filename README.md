# YouTube Downloader

A modern, self-hosted YouTube video downloader built with **Next.js**, **Tailwind CSS**, and **yt-dlp**.

Runs entirely in **Docker** — no local Node.js, ffmpeg, or yt-dlp needed.

## Features

- Paste a YouTube URL and instantly get available resolutions, up to whatever the source video actually offers (1080p/1440p/4K, etc. — see [How resolution & audio work](#how-resolution--audio-work))
- Choose your preferred resolution or audio-only MP3 with selectable bitrate (128/192/320kbps/best)
- Playlist support with batch/queue downloads — select several videos, pick a target quality, and let them download one by one, with pause/resume if rate-limited
- Custom filename pattern (`{title}`, `{resolution}`, `{ext}`) and an optional native "choose save folder" prompt (Chromium browsers)
- Download history, kept in your browser (no server-side storage)
- Downloads are streamed straight to your browser — no server-side library or accounts
- Clean, modern UI with dark mode support
- No database required

## Tech Stack

- **Frontend**: Next.js 16 + React 19 + Tailwind CSS 4
- **Backend**: Next.js API Routes (Node.js/TypeScript)
- **Downloader**: yt-dlp + ffmpeg (pre-installed inside the Docker image)
- **Container**: Docker + Docker Compose

## How to Run

### Option A — Docker (recommended)

Everything (Node.js, ffmpeg, yt-dlp) is bundled in the image — this is the
easiest way to run it and what `docker-compose.yml` is set up for.

**Prerequisites:** [Docker](https://docs.docker.com/get-docker/) + [Docker Compose](https://docs.docker.com/compose/install/)

```bash
# 1. Clone the repo
git clone https://github.com/<your-username>/youtube-downloader.git
cd youtube-downloader

# 2. Build and start (add -d to run detached/in the background)
docker-compose up --build

# 3. Open http://localhost:3000
```

Stop it with:

```bash
docker-compose down
```

Or without Compose:

```bash
docker build -t youtube-downloader .
docker run -p 3000:3000 youtube-downloader
```

### Option B — Local development (without Docker)

Use this if you're actively working on the code and want fast refresh.

**Prerequisites:** [Node.js 20+](https://nodejs.org/) and `ffmpeg` on your `PATH`
(yt-dlp itself is bundled via the `youtube-dl-exec` npm dependency, so no
separate install is needed for that).

```bash
# 1. Clone the repo
git clone https://github.com/<your-username>/youtube-downloader.git
cd youtube-downloader

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev

# 4. Open http://localhost:3000
```

Without `ffmpeg` on `PATH`, only the lowest-resolution progressive format
(360p) will download successfully — anything else (higher resolutions,
audio-only MP3) needs it to merge/extract streams (see
[How resolution & audio work](#how-resolution--audio-work)). Install it with:

- **Windows**: `winget install Gyan.FFmpeg` (restart your shell afterwards)
- **macOS**: `brew install ffmpeg`
- **Linux**: `apt install ffmpeg` / your distro's package manager

Other useful scripts:

```bash
npm run build   # production build
npm run start   # run the production build (still needs ffmpeg on PATH)
npm run lint    # eslint
```

## Configuration

All variables are optional. Copy `.env.example` to `.env` to customize.

| Variable | Default | Purpose |
|---|---|---|
| `YOUTUBE_DL_PATH` | auto-detected | Path to a specific yt-dlp binary. Set automatically inside Docker; useful locally if you want to pin a system-wide yt-dlp instead of the bundled one. |
| `TRUST_PROXY_HEADERS` | unset (`false`) | Whether to trust the `X-Forwarded-For`/`X-Real-IP` headers for per-IP rate limiting. Only enable this if a trusted reverse proxy sits in front and overwrites those headers itself — see [Security](#security). |

## How resolution & audio work

YouTube only serves resolutions above ~720p as separate video-only and
audio-only DASH streams — there's no single muxed file at 1080p+. This app
handles that transparently:

- **Progressive formats** (typically ≤360p, tagged "Audio") already contain
  both audio and video in one stream and download as-is.
- **DASH formats** (everything else — tagged "Audio + Video" in the UI) are
  video-only on YouTube's side. The app downloads the video stream plus the
  best matching audio stream and merges them with ffmpeg into a single MP4,
  automatically. Audio is preferred in AAC/m4a over Opus for the merge —
  Opus-in-MP4 is spec-valid but many players (Windows' built-in player,
  older browsers, some TVs) fail to play its audio track, even though the
  data is there.
- **Audio-only** downloads extract the best audio track and transcode it to
  MP3 at your chosen bitrate (128/192/320kbps, or source-best).
- The highest resolution offered in the picker is whatever YouTube actually
  has for that specific video — many official uploads (especially music
  videos) cap out at 1080p regardless of production quality; the app can't
  conjure a higher resolution than the source provides.

## Project Structure

```
app/
  api/
    info/route.ts                       # POST video/playlist metadata & formats
    download/route.ts                   # Start a download job
    download/progress/[jobId]/route.ts  # SSE job progress
    download/file/[jobId]/route.ts      # Stream the finished file
  components/                           # UI components (playlist, queue, history, settings, theme)
  hooks/useDownloadQueue.ts             # Sequential batch/queue download processor
  lib/                                  # yt-dlp wrapper, job store, rate limit, history, settings, save-file
  layout.tsx                            # Root layout
  page.tsx                              # Main UI
  globals.css                           # Global styles

Dockerfile           # Multi-stage Docker build
docker-compose.yml   # Docker Compose config
.env.example         # Documented, optional environment variables (copy to .env)
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/info` | POST | `{ url }` → video/playlist title, thumbnail, duration, and available formats |
| `/api/download` | POST | `{ url, formatId, hasAudio, audioOnly, audioBitrate }` → starts a download job, returns `{ jobId }` (202) |
| `/api/download/progress/[jobId]` | GET | Server-Sent Events stream of job progress (`downloading` → `merging` → `done`/`failed`) |
| `/api/download/file/[jobId]` | GET | Streams the finished file once the job is `done`; cleans up temp files afterwards |

## Security

This is designed as a **personal-use, self-hosted** tool, not a public
multi-tenant service. What's in place:

- **No shell execution.** yt-dlp is invoked via `child_process.spawn` with an
  argument array and no `shell: true` — user input is never interpreted by a
  shell, so classic command-injection payloads (`; | && $(...)`) in a URL or
  format ID can't escape into arbitrary commands.
- **URL allowlist.** Only `youtube.com`/`youtu.be`/`youtube-nocookie.com`/
  `music.youtube.com` URLs are accepted (validated via `new URL()` + hostname
  check), preventing SSRF to arbitrary hosts.
- **Input allowlisting.** `formatId` is restricted to yt-dlp's actual
  selector charset (`[\w./+-]`, max 64 chars) and `audioBitrate` to a fixed
  set of values — both are untrusted client input that feed directly into
  the yt-dlp command line.
- **No path traversal.** Temp filenames are always server-generated
  (`crypto.randomUUID()` + timestamp), never derived from user input; served
  files come from the job's internally-tracked path, not a client-supplied one.
- **Rate limiting.** In-memory, per-key fixed window: 20 info lookups/minute,
  5 downloads/5 minutes. **Caveat:** without a trusted reverse proxy in
  front, `X-Forwarded-For` is client-controlled and trivially spoofable, so
  by default the app ignores it and rate-limits with a single shared bucket
  instead (still caps total abuse, just not per-visitor). Set
  `TRUST_PROXY_HEADERS=true` only if you've put a proxy (nginx, Caddy,
  Cloudflare Tunnel, ...) in front that overwrites that header itself —
  otherwise leave it unset.
- **Non-root container.** The Docker image runs as an unprivileged `nextjs`
  user, limiting blast radius if yt-dlp/ffmpeg were ever compromised.
- **No persistence, no accounts.** No database, no sessions, no stored
  credentials — history and settings live only in the browser's
  `localStorage`. Downloaded files are temporary and swept via a TTL (15 min)
  even if a client never fetches them.

**Known limitations, be aware of:**
- The rate limiter is in-memory and per-instance — it resets on restart and
  doesn't coordinate across multiple replicas.
- There's no authentication. If you expose this beyond your own machine/LAN,
  put it behind something that authenticates requests (a reverse proxy with
  basic auth, a VPN, Cloudflare Access, etc.) — don't publish it to the open
  internet as-is.
- yt-dlp/ffmpeg versions are pinned in the Dockerfile (`YTDLP_VERSION`) for
  reproducible builds; bump them deliberately to pick up security fixes.

## Notes

- **For personal use only**. Respect YouTube's Terms of Service.
- Downloads are processed server-side and streamed to the browser.
- No data is persisted server-side; no database is needed.
- ffmpeg and yt-dlp are pre-installed inside the Docker container.

## License

MIT

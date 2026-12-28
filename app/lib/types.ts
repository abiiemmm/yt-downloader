export type VideoFormat = {
  formatId: string;
  resolution: string;
  ext: string;
  filesize: number | null;
  totalFilesize?: number | null;
  hasAudio: boolean;
  fps: number | null;
  isAudioOnly?: boolean;
};

export type DownloadLimits = { maxBytes: number; timeoutMs: number };

export type VideoInfo = {
  limits: DownloadLimits;
  type: "video";
  title: string;
  thumbnail: string;
  duration: number;
  formats: VideoFormat[];
};

export type PlaylistEntry = {
  id: string;
  title: string;
  thumbnail: string;
  duration: number;
  url: string;
};

export type PlaylistInfo = {
  type: "playlist";
  title: string;
  entries: PlaylistEntry[];
};

export type InfoResult = VideoInfo | PlaylistInfo;

export type DownloadProgress = {
  status: "starting" | "pending" | "downloading" | "merging" | "saving";
  percent: number;
};

export type AudioBitrate = "best" | "320" | "192" | "128";

export type BatchQuality = "best" | "2160" | "1440" | "1080" | "720" | "480" | "360" | "audio";

export type QueueItemStatus =
  "queued" | "fetching" | "downloading" | "merging" | "saving" | "done" | "error";

export type QueueItem = {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
  quality: BatchQuality;
  audioBitrate: AudioBitrate;
  status: QueueItemStatus;
  percent: number;
  error?: string;
};

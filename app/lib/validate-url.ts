const VALID_DOMAINS = [
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
];

export function isValidYouTubeVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    const hostname = parsed.hostname.toLowerCase();

    if (!VALID_DOMAINS.includes(hostname)) return false;

    if (hostname === "youtu.be") {
      return parsed.pathname.length > 1;
    }

    const videoId = parsed.searchParams.get("v");
    return !!videoId && videoId.length >= 10;
  } catch {
    return false;
  }
}

export function isValidYouTubePlaylistUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    const hostname = parsed.hostname.toLowerCase();

    if (!VALID_DOMAINS.includes(hostname)) return false;
    if (parsed.pathname !== "/playlist") return false;

    const listId = parsed.searchParams.get("list");
    return !!listId && listId.length >= 10;
  } catch {
    return false;
  }
}

export function isValidYouTubeUrl(url: string): boolean {
  return isValidYouTubeVideoUrl(url) || isValidYouTubePlaylistUrl(url);
}

const hosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
]);

export const videoIdPattern = /^[\w-]{11}$/;
export const formatIdPattern = /^\d{1,6}(?:-[\w-]{1,32})?$/;

export function parseYouTubeUrl(input: unknown) {
  if (typeof input !== "string" || input.length > 2048) return null;
  const value = input.trim();
  if (!value || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
    if (!hosts.has(url.hostname) || url.username || url.password || url.port) return null;

    // Only pass an ID and a known HTTPS endpoint to the downloader.
    const path = url.pathname.replace(/\/$/, "");
    let id: string | null | undefined;
    if (url.hostname === "youtu.be") {
      id = path.slice(1);
    } else if (path === "/playlist") {
      const list = url.searchParams.get("list");
      if (!list || !/^[\w-]{10,128}$/.test(list)) return null;
      return {
        type: "playlist" as const,
        id: list,
        url: "https://www.youtube.com/playlist?list=" + list,
      };
    } else if (path === "/watch") {
      id = url.searchParams.get("v");
    } else {
      id = path.match(/^\/(?:shorts|embed|live|v)\/([\w-]+)$/)?.[1];
    }
    if (!id || !videoIdPattern.test(id)) return null;
    return { type: "video" as const, id, url: "https://www.youtube.com/watch?v=" + id };
  } catch {
    return null;
  }
}

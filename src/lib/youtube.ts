/**
 * YouTube link parsing + inline embed. Paste any standard YouTube URL
 * (watch?v=, youtu.be/, /shorts/, /embed/, /live/) and render it in-app.
 * No external window. Returns null for non-YouTube URLs.
 */

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "music.youtube.com",
]);

export function normalizeVideoUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isYouTubeUrl(value: string | null | undefined): boolean {
  const normalized = normalizeVideoUrl(value);
  if (!normalized) return false;
  try {
    const url = new URL(normalized);
    return YOUTUBE_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** Extract a YouTube video id from common URL shapes. */
export function getYouTubeVideoId(value: string | null | undefined): string | null {
  const normalized = normalizeVideoUrl(value);
  if (!normalized) return null;
  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    return null;
  }
  if (!YOUTUBE_HOSTS.has(url.hostname.toLowerCase())) return null;

  // youtu.be/VIDEO_ID
  if (url.hostname.toLowerCase().includes("youtu.be")) {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id ? id.split("?")[0].split("&")[0] : null;
  }

  // /watch?v=VIDEO_ID
  const v = url.searchParams.get("v");
  if (v) return v;

  // /shorts/VIDEO_ID, /embed/VIDEO_ID, /live/VIDEO_ID, /v/VIDEO_ID
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length >= 2) {
    const marker = parts[0].toLowerCase();
    if (marker === "shorts" || marker === "embed" || marker === "live" || marker === "v") {
      return parts[1].split("?")[0].split("&")[0];
    }
  }

  return null;
}

/** Build a YouTube embed URL suitable for an iframe src. */
export function getYouTubeEmbedUrl(value: string | null | undefined, params?: URLSearchParams): string | null {
  const id = getYouTubeVideoId(value);
  if (!id) return null;
  const url = new URL(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`);
  url.searchParams.set("rel", "0");
  url.searchParams.set("modestbranding", "1");
  url.searchParams.set("playsinline", "1");
  if (params) {
    for (const [k, v] of params) url.searchParams.set(k, v);
  }
  return url.toString();
}

/** Build a YouTube thumbnail URL. */
export function getYouTubeThumbnail(value: string | null | undefined): string | null {
  const id = getYouTubeVideoId(value);
  return id ? `https://img.youtube.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : null;
}

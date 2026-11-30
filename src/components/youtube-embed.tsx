"use client";

import { useState } from "react";
import { Play, Video } from "lucide-react";
import { getYouTubeEmbedUrl, getYouTubeThumbnail, isYouTubeUrl, normalizeVideoUrl } from "@/lib/youtube";
import { cn } from "@/lib/utils";

/**
 * Inline YouTube video. Paste a YouTube link; it renders inside the app
 * (no new window). Falls back to a link card for non-YouTube URLs.
 */
export function YouTubeEmbed({
  url,
  title = "Exercise video",
  className,
}: {
  url: string | null | undefined;
  title?: string;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const normalized = normalizeVideoUrl(url);
  if (!normalized) return null;

  const embed = getYouTubeEmbedUrl(normalized);
  const thumb = getYouTubeThumbnail(normalized);
  const youtube = isYouTubeUrl(normalized);

  if (!embed || !youtube) {
    // Non-YouTube video URL: still show in-app via native video if possible, else link card.
    const canVideo = /\.(mp4|webm|ogg|mov)(\?|$)/i.test(normalized);
    if (canVideo) {
      return (
        <div className={cn("overflow-hidden rounded-xl border border-edge bg-black", className)}>
          <video controls playsInline className="aspect-video w-full" preload="metadata">
            <source src={normalized} />
          </video>
        </div>
      );
    }
    return (
      <a href={normalized} className={cn("block rounded-xl border border-edge bg-panel p-3 text-[11px] text-muted hover:border-edge-strong", className)}>
        <Video className="mb-1 h-4 w-4 text-accent" />
        {title} · {normalized}
      </a>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border border-edge bg-black", className)}>
      {!loaded && thumb ? (
        <button
          type="button"
          onClick={() => setLoaded(true)}
          className="group relative block aspect-video w-full overflow-hidden bg-black"
          aria-label={`Play ${title}`}
        >
          <img src={thumb} alt="" className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100" />
          <span className="absolute inset-0 grid place-items-center bg-black/25 transition group-hover:bg-black/15">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-accent text-[#051014] shadow-lg transition group-hover:scale-105">
              <Play className="h-6 w-6 translate-x-[1px] fill-current" />
            </span>
          </span>
        </button>
      ) : (
        <iframe
          src={embed}
          title={title}
          className="aspect-video w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
    </div>
  );
}

/** Compact input + preview for pasting a YouTube link. */
export function YouTubeLinkInput({
  value,
  onChange,
  id = "video-url",
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}) {
  return (
    <div className="space-y-2">
      <div>
        <label className="eyebrow mb-1.5 block" htmlFor={id}>YouTube video link</label>
        <input
          id={id}
          type="url"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://www.youtube.com/watch?v=… or https://youtu.be/…"
          className="field"
          maxLength={500}
        />
      </div>
      {value.trim() ? <YouTubeEmbed url={value} title="Video preview" /> : null}
      <p className="text-[10px] text-faint">Paste a YouTube link. It plays inline — no new window.</p>
    </div>
  );
}

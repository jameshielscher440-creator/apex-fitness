"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Video, X } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { YouTubeEmbed } from "@/components/youtube-embed";
import { toast } from "@/components/toast";

export function ExerciseVideoEditor({
  exerciseId,
  exerciseName,
  videoUrl,
}: {
  exerciseId: string;
  exerciseName: string;
  videoUrl: string | null;
}) {
  const router = useRouter();
  const { updateExerciseVideo } = useApex();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(videoUrl ?? "");
  const [saving, setSaving] = useState(false);

  function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = updateExerciseVideo(exerciseId, value.trim() || null);
      if (!result.ok) {
        toast(result.error ?? "Could not save video.", "error");
        setSaving(false);
        return;
      }
      toast("Video saved", "success");
      setSaving(false);
      setOpen(false);
    } catch {
      toast("Could not save video.", "error");
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {videoUrl ? <YouTubeEmbed url={videoUrl} title={exerciseName} /> : null}

      {open ? (
        <form onSubmit={save} className="space-y-2 rounded-xl border border-edge bg-white/[0.015] p-2.5">
          <label className="eyebrow block" htmlFor={`video-${exerciseId}`}>YouTube video link</label>
          <input
            id={`video-${exerciseId}`}
            type="url"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            className="field h-9 text-[11px]"
            maxLength={500}
            autoFocus
          />
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary h-8 flex-1 text-[11px]">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Save
            </button>
            <button type="button" onClick={() => { setValue(videoUrl ?? ""); setOpen(false); }} className="btn-secondary h-8 px-3 text-[11px]">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {value.trim() ? <YouTubeEmbed url={value} title="Preview" /> : null}
          <p className="text-[9px] text-faint">Paste a YouTube link. Plays inline; no new window.</p>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/[0.02] px-2.5 py-1.5 text-[10px] font-medium text-muted hover:border-edge-strong hover:text-ink">
          <Video className="h-3 w-3" />
          {videoUrl ? "Change video" : "Add video"}
        </button>
      )}
    </div>
  );
}

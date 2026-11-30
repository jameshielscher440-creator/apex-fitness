"use client";

import { ChevronDown, Info, Video } from "lucide-react";
import { YouTubeEmbed } from "@/components/youtube-embed";
import { cn } from "@/lib/utils";
import type { ActiveExerciseData } from "@/lib/types";

const DEFAULT_TEMPO = "Controlled eccentric (2–3s down), smooth explosive concentric, no bouncing.";

export function ExerciseInfoPanel({ exercise }: { exercise: ActiveExerciseData }) {
  const rows: Array<[string, string]> = [
    ["Primary", exercise.muscleGroup],
    ["Equipment", exercise.equipment],
    ["Target", `${exercise.targetSets} × ${exercise.repsMin}–${exercise.repsMax} @ RPE ${exercise.rpeMin}–${exercise.rpeMax}`],
    ["Rest", `${exercise.restSeconds}s`],
    ["Movement", exercise.movementPattern ?? inferMovement(exercise.name)],
    ["Tempo", exercise.tempo ?? DEFAULT_TEMPO],
    ["Stretch bias", exercise.stretchBias ?? inferStretch(exercise.name)],
    ["Joint comfort", exercise.jointComfort ?? "Watch for joint pain; reduce range or swap if needed."],
  ];

  return (
    <details className="group/info mt-2.5 rounded-lg border border-white/[0.045] bg-white/[0.015]">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint transition hover:text-muted">
        <ChevronDown className="h-3 w-3 transition-transform group-open/info:rotate-180" />
        More info
        {exercise.videoUrl ? <Video className="h-3 w-3 text-accent/60" /> : null}
      </summary>
      <div className="space-y-2.5 px-2.5 pb-2.5 pt-1">
        <div className="grid gap-1.5 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="rounded-lg border border-white/[0.045] bg-white/[0.01] px-2 py-1.5">
              <p className="font-mono text-[8px] uppercase tracking-wider text-faint">{label}</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-white/[0.045] bg-white/[0.01] px-2 py-1.5">
          <p className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-wider text-faint"><Info className="h-3 w-3" />Execution cue</p>
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{exercise.cues || "No execution notes yet."}</p>
        </div>

        {exercise.commonMistakes ? (
          <div className="rounded-lg border border-amber-300/15 bg-amber-300/[0.03] px-2 py-1.5">
            <p className="font-mono text-[8px] uppercase tracking-wider text-amber-200/70">Common mistakes</p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-amber-100/80">{exercise.commonMistakes}</p>
          </div>
        ) : null}

        {exercise.videoUrl ? (
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-wider text-faint"><Video className="h-3 w-3" />Video</p>
            <YouTubeEmbed url={exercise.videoUrl} title={exercise.name} />
          </div>
        ) : null}

        {exercise.previous ? (
          <p className={cn("text-[10px] text-faint")}>
            Previous: {exercise.previous.sets.map((s) => `${s.weight}×${s.reps}${s.rpe != null ? `@${s.rpe}` : ""}`).join(", ")}
          </p>
        ) : null}
      </div>
    </details>
  );
}

function inferMovement(name: string) {
  const n = name.toLowerCase();
  if (n.includes("press") || n.includes("push") || n.includes("dip")) return "Push";
  if (n.includes("row") || n.includes("pull") || n.includes("curl")) return "Pull";
  if (n.includes("squat") || n.includes("lunge") || n.includes("leg press")) return "Squat";
  if (n.includes("deadlift") || n.includes("rdl") || n.includes("hinge") || n.includes("thrust")) return "Hinge";
  return "Mixed";
}

function inferStretch(name: string) {
  const n = name.toLowerCase();
  if (n.includes("fly") || n.includes("rdl") || n.includes("pulldown") || n.includes("curl")) return "Lengthens at stretch; full range";
  if (n.includes("pressdown") || n.includes("extension") || n.includes("calf")) return "Peak contraction";
  return "Full range of motion";
}

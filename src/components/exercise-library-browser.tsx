"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { toast } from "@/components/toast";
import { MuscleChip } from "@/components/ui/muscle-chip";
import { ExerciseVideoEditor } from "@/components/exercise-video-editor";
import { ExerciseEditor } from "@/components/exercise-editor";
import { YouTubeLinkInput } from "@/components/youtube-embed";
import {
  EQUIPMENT_OPTIONS,
  MUSCLE_GROUPS,
  MUSCLE_META,
} from "@/lib/constants";
import type { LibraryExercise } from "@/lib/types";
import { relativeDayLabel } from "@/lib/utils";

export function ExerciseLibraryBrowser({
  exercises,
  counts,
}: {
  exercises: LibraryExercise[];
  counts: Record<string, number>;
}) {
  const router = useRouter();
  const { createCustomExercise, deleteExercise } = useApex();
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string>("All");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [group, setGroup] = useState<string>("Chest");
  const [equipment, setEquipment] = useState<string>("Machine");
  const [cues, setCues] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dialogOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDialogOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [dialogOpen]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return exercises.filter((exercise) => {
      if (muscle !== "All" && exercise.muscleGroup !== muscle) return false;
      if (!normalized) return true;
      return (
        exercise.name.toLowerCase().includes(normalized) ||
        exercise.equipment.toLowerCase().includes(normalized) ||
        exercise.muscleGroup.toLowerCase().includes(normalized) ||
        (exercise.secondaryMuscles ?? "").toLowerCase().includes(normalized)
      );
    });
  }, [exercises, muscle, query]);

  function openDialog() {
    setName("");
    setGroup("Chest");
    setEquipment("Machine");
    setCues("");
    setVideoUrl("");
    setDialogOpen(true);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const result = createCustomExercise({
        name,
        muscleGroup: group,
        equipment,
        cues,
        videoUrl: videoUrl.trim() || null,
      });
      if (!result.ok) {
        toast(result.error ?? "Could not create the exercise.", "error");
        setSaving(false);
        return;
      }
      toast("Custom exercise added to your library.", "success");
      setDialogOpen(false);
      setSaving(false);
      setQuery("");
      setMuscle(group);
    } catch {
      toast("Could not create the exercise.", "error");
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search movements, muscles, equipment…"
            aria-label="Search exercise library"
            className="field h-11 pl-10 pr-10"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-faint transition hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button type="button" onClick={openDialog} className="btn-primary h-11 shrink-0">
          <Plus className="h-4 w-4" />
          Add custom exercise
        </button>
      </div>

      <div className="scrollbar-none -mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {["All", ...MUSCLE_GROUPS].map((option) => {
          const active = muscle === option;
          const color =
            option === "All"
              ? "#22D3EE"
              : MUSCLE_META[option as keyof typeof MUSCLE_META].color;
          const count =
            option === "All"
              ? exercises.length
              : (counts[option] ?? 0);
          return (
            <button
              key={option}
              type="button"
              onClick={() => setMuscle(option)}
              aria-pressed={active}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
                active
                  ? "text-ink"
                  : "border-edge bg-panel-2 text-faint hover:border-edge-strong hover:text-muted"
              }`}
              style={
                active
                  ? {
                      borderColor: `${color}40`,
                      backgroundColor: `${color}12`,
                    }
                  : undefined
              }
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {option}
              <span className="font-mono text-[9px] text-faint">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
          {filtered.length} {filtered.length === 1 ? "movement" : "movements"}
          {muscle !== "All" ? ` · ${muscle}` : ""}
        </p>
        <p className="hidden font-mono text-[9px] uppercase tracking-[0.14em] text-faint sm:block">
          Best e1RM uses all working sets
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-edge px-6 py-16 text-center">
          <Dumbbell className="mx-auto h-6 w-6 text-faint" />
          <p className="mt-3 text-sm font-medium text-ink">
            Nothing matches that filter
          </p>
          <p className="mt-1 text-xs text-faint">
            Try a different search, or add your own movement.
          </p>
          <button
            type="button"
            onClick={openDialog}
            className="btn-secondary mt-4 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add custom exercise
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((exercise) => (
            <article
              key={exercise.id}
              className="group flex animate-fade-up flex-col rounded-2xl border border-edge bg-panel/80 p-4 transition-colors hover:border-edge-strong"
            >
              <div className="flex items-start justify-between gap-2">
                <MuscleChip muscle={exercise.muscleGroup} />
                <div className="flex items-center gap-1.5">
                  {exercise.source === "user" && (
                    <span className="chip border-violet-400/20 bg-violet-400/[0.07] text-violet-300">
                      <Sparkles className="h-2.5 w-2.5" />
                      Custom
                    </span>
                  )}
                  {exercise.source === "ai" && (
                    <span className="chip border-edge bg-panel-2 text-faint">
                      <Sparkles className="h-2.5 w-2.5" />
                      AI
                    </span>
                  )}
                  <span className="font-mono text-[8.5px] uppercase tracking-wider text-faint">
                    {exercise.equipment}
                  </span>
                </div>
                {exercise.source === "user" ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete custom exercise "${exercise.name}"? This cannot be undone.`)) {
                        const result = deleteExercise(exercise.id);
                        if (!result.ok) toast(result.error ?? "Could not delete exercise.", "error");
                        else toast("Custom exercise deleted.", "success");
                      }
                    }}
                    className="btn-icon h-7 w-7"
                    aria-label={`Delete ${exercise.name}`}
                    title="Delete custom exercise"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </button>
                ) : (
                  <span className="font-mono text-[8.5px] uppercase tracking-wider text-faint" title={exercise.source === "ai" ? "AI-generated exercises cannot be deleted" : "Built-in exercises cannot be deleted"}>
                    {exercise.source === "ai" ? "Protected" : "Protected"}
                  </span>
                )}
              </div>

              <h3 className="mt-3 text-[15px] font-semibold tracking-[-0.015em] text-ink">
                {exercise.name}
              </h3>
              {exercise.secondaryMuscles && (
                <p className="mt-0.5 text-[10px] text-faint">
                  {exercise.secondaryMuscles}
                </p>
              )}
              <p className="mt-2 line-clamp-2 min-h-[32px] text-[11px] leading-relaxed text-muted/75">
                {exercise.cues || "No execution notes yet."}
              </p>
              <p className="mt-1.5 font-mono text-[8.5px] uppercase tracking-wider text-faint">
                {exercise.movementPattern ?? "Mixed"} · {exercise.tempo ?? "controlled"} · {exercise.stretchBias ?? "full range"}
              </p>

              <ExerciseVideoEditor exerciseId={exercise.id} exerciseName={exercise.name} videoUrl={exercise.videoUrl ?? null} />
              <ExerciseEditor exercise={exercise} />

              <div className="mt-auto flex items-end justify-between border-t border-edge pt-3">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                    Best e1RM
                  </p>
                  <p className="mt-0.5 font-mono text-[13px] font-medium tabular-nums text-ink">
                    {exercise.bestE1rm > 0
                      ? `${exercise.bestE1rm} kg`
                      : "Bodyweight"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                    Last trained
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-muted">
                    {exercise.lastPerformedAt
                      ? relativeDayLabel(exercise.lastPerformedAt)
                      : "Not yet"}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {dialogOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialogOpen(false);
          }}
        >
          <form
            onSubmit={handleSubmit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-exercise-title"
            className="max-h-[92dvh] w-full max-w-md animate-slide-up overflow-y-auto rounded-t-3xl border border-edge-strong bg-panel p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Library</p>
                <h2
                  id="custom-exercise-title"
                  className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-ink"
                >
                  Add a custom exercise
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-faint transition hover:bg-raised hover:text-ink"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3.5">
              <div>
                <label className="eyebrow mb-1.5 block" htmlFor="exercise-name">
                  Exercise name
                </label>
                <input
                  id="exercise-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Safety Bar Squat"
                  className="field"
                  maxLength={80}
                  required
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="eyebrow mb-1.5 block"
                    htmlFor="exercise-muscle"
                  >
                    Muscle group
                  </label>
                  <select
                    id="exercise-muscle"
                    value={group}
                    onChange={(event) => setGroup(event.target.value)}
                    className="field appearance-none"
                  >
                    {MUSCLE_GROUPS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    className="eyebrow mb-1.5 block"
                    htmlFor="exercise-equipment"
                  >
                    Equipment
                  </label>
                  <select
                    id="exercise-equipment"
                    value={equipment}
                    onChange={(event) => setEquipment(event.target.value)}
                    className="field appearance-none"
                  >
                    {EQUIPMENT_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="eyebrow mb-1.5 block" htmlFor="exercise-cues">
                  Execution cue
                </label>
                <textarea
                  id="exercise-cues"
                  value={cues}
                  onChange={(event) => setCues(event.target.value)}
                  placeholder="One or two technical cues you want to remember in the gym."
                  className="field min-h-[90px] resize-none"
                  maxLength={600}
                />
              </div>
              <YouTubeLinkInput id="exercise-video" value={videoUrl} onChange={setVideoUrl} />
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="btn-secondary h-10 flex-1 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary h-10 flex-1 text-xs"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add to library
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

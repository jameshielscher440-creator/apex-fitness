"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Dumbbell, Search, X } from "lucide-react";
import {
  MUSCLE_GROUPS,
  MUSCLE_META,
} from "@/lib/constants";
import { swapsFor } from "@/lib/exercise-swaps";
import type { ExerciseOption } from "@/lib/types";
import { cn, formatWeight, relativeDayLabel } from "@/lib/utils";

export interface PickerTarget {
  name: string;
  movementPattern?: string | null;
}

export function ExercisePickerDialog({
  open,
  onClose,
  mode,
  exercises,
  usedIds,
  currentId,
  currentExercise,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  mode: "add" | "swap";
  exercises: ExerciseOption[];
  usedIds: Set<string>;
  currentId?: string | null;
  currentExercise?: PickerTarget | null;
  onChoose: (exercise: ExerciseOption) => void;
}) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string>("All");

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setMuscle(
      currentExercise
        ? exercises.find((exercise) => exercise.id === currentId)?.muscleGroup ?? "All"
        : "All",
    );
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, currentId, currentExercise, exercises, onClose]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return exercises.filter((exercise) => {
      if (exercise.id === currentId) return false;
      if (muscle !== "All" && exercise.muscleGroup !== muscle) return false;
      if (!needle) return true;
      return (
        exercise.name.toLowerCase().includes(needle) ||
        exercise.equipment.toLowerCase().includes(needle) ||
        exercise.muscleGroup.toLowerCase().includes(needle)
      );
    });
  }, [exercises, currentId, muscle, query]);

  const suggested = useMemo(() => {
    if (!currentExercise) return [];
    const names = swapsFor(currentExercise.name, 4, currentExercise.movementPattern).map(
      (option) => option.name.toLowerCase(),
    );
    return names
      .map((name) =>
        exercises.find(
          (exercise) =>
            exercise.name.toLowerCase() === name && exercise.id !== currentId,
        ),
      )
      .filter((exercise): exercise is ExerciseOption => Boolean(exercise));
  }, [currentExercise, currentId, exercises]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exercise-picker-title"
        className="flex max-h-[88dvh] w-full max-w-lg animate-slide-up flex-col rounded-t-3xl border border-edge-strong bg-[#15181f] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[80vh] sm:rounded-3xl sm:pb-0"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.055] p-4 sm:p-5">
          <div>
            <p className="eyebrow">Exercise library</p>
            <h2
              id="exercise-picker-title"
              className="mt-1 text-base font-semibold tracking-[-0.015em] text-ink"
            >
              {mode === "swap" ? "Swap exercise" : "Add exercise"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-faint transition hover:bg-white/[0.06] hover:text-ink"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-white/[0.055] p-3.5 sm:px-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the library…"
              className="field h-10 pl-9 text-xs"
              autoFocus
              aria-label="Search exercises"
            />
          </div>
          <div className="scrollbar-none mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
            {["All", ...MUSCLE_GROUPS].map((item) => {
              const active = muscle === item;
              const color =
                item === "All"
                  ? "#22D3EE"
                  : MUSCLE_META[item as keyof typeof MUSCLE_META].color;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMuscle(item)}
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium transition",
                    active
                      ? "text-ink"
                      : "border-white/[0.07] text-faint hover:text-muted",
                  )}
                  style={
                    active
                      ? { borderColor: `${color}40`, backgroundColor: `${color}10` }
                      : undefined
                  }
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2.5 sm:p-3">
          {suggested.length > 0 && !query ? (
            <div className="mb-2 border-b border-white/[0.055] pb-2.5">
              <p className="mb-1.5 flex items-center gap-1.5 px-2 font-mono text-[8px] uppercase tracking-[0.16em] text-amber-200/80">
                <ArrowLeftRight className="h-3 w-3" />
                Suggested swaps
              </p>
              <div className="flex flex-wrap gap-1.5 px-2">
                {suggested.map((exercise) => (
                  <button
                    key={exercise.id}
                    type="button"
                    onClick={() => onChoose(exercise)}
                    className="rounded-md border border-amber-300/20 bg-amber-300/[0.05] px-2 py-1 text-left text-[10.5px] font-medium text-amber-100/90 transition hover:bg-amber-300/[0.1]"
                  >
                    {exercise.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <Dumbbell className="mx-auto h-5 w-5 text-white/15" />
              <p className="mt-2 text-xs text-faint">No exercises match this filter.</p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {filtered.map((exercise) => {
                const alreadyUsed = usedIds.has(exercise.id);
                return (
                  <button
                    key={exercise.id}
                    type="button"
                    onClick={() => onChoose(exercise)}
                    disabled={alreadyUsed && mode === "add"}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition",
                      alreadyUsed && mode === "add"
                        ? "cursor-not-allowed opacity-40"
                        : "hover:bg-white/[0.045]",
                    )}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          MUSCLE_META[exercise.muscleGroup as keyof typeof MUSCLE_META]
                            ?.color ?? "#64748b",
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-ink">
                        {exercise.name}
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-[8.5px] uppercase tracking-wider text-faint">
                        {exercise.muscleGroup} · {exercise.equipment}
                        {exercise.bestE1rm > 0
                          ? ` · best ${formatWeight(exercise.bestE1rm)} kg`
                          : ""}
                      </span>
                    </span>
                    {alreadyUsed && mode === "add" ? (
                      <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                        Added
                      </span>
                    ) : (
                      <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                        {exercise.lastPerformedAt
                          ? relativeDayLabel(exercise.lastPerformedAt)
                          : "New"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

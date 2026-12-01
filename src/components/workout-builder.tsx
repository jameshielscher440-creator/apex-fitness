"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  GripVertical,
  Loader2,
  Play,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { toast } from "@/components/toast";
import { MuscleChip } from "@/components/ui/muscle-chip";
import { PageHeader } from "@/components/ui/page-header";
import {
  MUSCLE_GROUPS,
  MUSCLE_META,
  RPE_OPTIONS,
} from "@/lib/constants";
import type { ExerciseOption, WorkoutEditorRow } from "@/lib/types";
import { cn, formatRpe, formatWeight, relativeDayLabel } from "@/lib/utils";

function blankRow(exercise: ExerciseOption): WorkoutEditorRow {
  return {
    id: null,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    muscleGroup: exercise.muscleGroup,
    equipment: exercise.equipment,
    cues: exercise.cues,
    targetSets: 3,
    repsMin: 8,
    repsMax: 12,
    rpeMin: 8,
    rpeMax: 9,
    restSeconds: 90,
    notes: "",
  };
}

const numberFieldClass =
  "h-9 w-full rounded-lg border border-white/[0.08] bg-[#0f1217] px-2 text-center font-mono text-[12px] tabular-nums text-ink outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/10";

export function WorkoutBuilder({
  exercises,
}: {
  exercises: ExerciseOption[];
}) {
  const router = useRouter();
  const { createWorkout, startWorkout } = useApex();
  const [name, setName] = useState("");
  const [focus, setFocus] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<WorkoutEditorRow[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerMuscle, setPickerMuscle] = useState<string>("All");
  const [saving, setSaving] = useState(false);
  const [startAfterSave, setStartAfterSave] = useState(false);

  const usedIds = useMemo(() => new Set(rows.map((row) => row.exerciseId)), [rows]);

  useEffect(() => {
    if (!pickerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);

  const pickerExercises = useMemo(() => {
    const query = pickerQuery.trim().toLowerCase();
    const currentId = swapIndex != null ? rows[swapIndex]?.exerciseId : null;
    return exercises.filter((exercise) => {
      if (exercise.id === currentId) return false;
      if (pickerMuscle !== "All" && exercise.muscleGroup !== pickerMuscle)
        return false;
      if (query) {
        return (
          exercise.name.toLowerCase().includes(query) ||
          exercise.equipment.toLowerCase().includes(query) ||
          exercise.muscleGroup.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [exercises, pickerMuscle, pickerQuery, rows, swapIndex]);

  function updateRow(index: number, patch: Partial<WorkoutEditorRow>) {
    setRows((prev) =>
      prev.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row
      )
    );
  }

  function move(index: number, direction: -1 | 1) {
    setRows((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index));
  }

  function openPicker(index: number | null) {
    setSwapIndex(index);
    setPickerMuscle(index != null ? (rows[index]?.muscleGroup ?? "All") : "All");
    setPickerQuery("");
    setPickerOpen(true);
  }

  function chooseExercise(exercise: ExerciseOption) {
    if (swapIndex != null) {
      const index = swapIndex;
      setRows((prev) =>
        prev.map((row, rowIndex) =>
          rowIndex === index
            ? {
                ...row,
                exerciseId: exercise.id,
                exerciseName: exercise.name,
                muscleGroup: exercise.muscleGroup,
                equipment: exercise.equipment,
                cues: exercise.cues,
                notes: "",
              }
            : row
        )
      );
      toast(`Swapped in ${exercise.name}.`, "success");
    } else {
      setRows((prev) => [...prev, blankRow(exercise)]);
      toast(`${exercise.name} added.`, "success");
    }
    setPickerOpen(false);
  }

  function handleSave(start: boolean) {
    if (saving) return;
    if (!name.trim()) {
      toast("Give the workout a name.", "error");
      return;
    }
    if (rows.length === 0) {
      toast("Add at least one exercise before saving.", "error");
      return;
    }
    setSaving(true);
    setStartAfterSave(start);
    try {
      const result = createWorkout({
        name,
        focus,
        notes,
        rows: rows.map((row) => ({
          exerciseId: row.exerciseId,
          targetSets: row.targetSets,
          repsMin: row.repsMin,
          repsMax: row.repsMax,
          rpeMin: row.rpeMin,
          rpeMax: row.rpeMax,
          restSeconds: row.restSeconds,
          notes: row.notes,
        })),
      });
      if (!result.ok || !result.value) {
        toast(result.error ?? "Could not create the workout.", "error");
        setSaving(false);
        return;
      }
      const created = result.value;
      if (start) {
        const started = startWorkout(created.workoutId);
        if (!started.ok || !started.value) {
          toast(started.error ?? "Workout saved, but the session could not start.", "error");
          router.push(`/workouts/edit?id=${created.workoutId}`);
          return;
        }
        toast(
          started.value.resumed
            ? "Resumed your session in progress."
            : "Workout created. Session started.",
          "success"
        );
        router.push(`/session/live?session=${started.value.sessionId}`);
        return;
      }
      toast("Custom workout created.", "success");
      router.push(`/programs/view?id=${created.programId}`);
    } catch {
      toast("Could not create the workout.", "error");
      setSaving(false);
    }
  }

  const totalSets = rows.reduce((sum, row) => sum + row.targetSets, 0);

  return (
    <div>
      <Link
        href="/programs"
        className="mb-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Programs & splits
      </Link>

      <PageHeader
        eyebrow="Custom workout"
        title="Build a session"
        description="Pull movements from the library, order them for the gym, and set targets. It will live in your Custom Workouts section and can be started any time."
        actions={
          <>
            <Link href="/programs" className="btn-ghost h-10 text-xs">
              Cancel
            </Link>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={saving}
              className="btn-secondary h-10 text-xs"
            >
              {saving && !startAfterSave ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={saving}
              className="btn-primary h-10 text-xs"
            >
              {saving && startAfterSave ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              Save & start
            </button>
          </>
        }
      />

      <section className="card mb-5 p-4 sm:p-5">
        <p className="eyebrow mb-3">Session details</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              className="mb-1.5 block text-[10px] text-faint"
              htmlFor="builder-name"
            >
              Workout name
            </label>
            <input
              id="builder-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              className="field"
              placeholder="e.g. Saturday Arms & Shoulders"
              autoFocus
            />
          </div>
          <div>
            <label
              className="mb-1.5 block text-[10px] text-faint"
              htmlFor="builder-focus"
            >
              Focus
            </label>
            <input
              id="builder-focus"
              value={focus}
              onChange={(event) => setFocus(event.target.value)}
              maxLength={80}
              className="field"
              placeholder="e.g. Biceps · Triceps · Side delts"
            />
          </div>
        </div>
        <div className="mt-3">
          <label
            className="mb-1.5 block text-[10px] text-faint"
            htmlFor="builder-notes"
          >
            Session note
          </label>
          <input
            id="builder-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={500}
            className="field"
            placeholder="Optional intent or reminder for this session."
          />
        </div>
      </section>

      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Exercise order</h2>
          <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-faint">
            {rows.length} exercises · {totalSets} target sets
          </p>
        </div>
        <button
          type="button"
          onClick={() => openPicker(null)}
          className="btn-secondary h-9 px-3 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add exercise
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.08] px-6 py-14 text-center">
          <Dumbbell className="mx-auto h-6 w-6 text-white/15" />
          <p className="mt-3 text-sm font-medium text-ink">
            Start with your first movement
          </p>
          <p className="mt-1 text-xs text-faint">
            Pick from {exercises.length} exercises across nine muscle groups.
          </p>
          <button
            type="button"
            onClick={() => openPicker(null)}
            className="btn-primary mt-4 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add exercise
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <section
              key={`${row.exerciseId}-${index}`}
              className="animate-fade-up rounded-2xl border border-edge bg-panel/85 p-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center gap-1 pt-0.5">
                  <GripVertical className="h-4 w-4 text-white/15" />
                  <span className="font-mono text-[9px] text-white/25">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14px] font-semibold text-ink">
                      {row.exerciseName}
                    </h3>
                    <MuscleChip muscle={row.muscleGroup} />
                  </div>
                  <p className="mt-1 text-[10px] text-faint">{row.equipment}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    className="btn-icon h-8 w-8"
                    aria-label={`Move ${row.exerciseName} up`}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === rows.length - 1}
                    className="btn-icon h-8 w-8"
                    aria-label={`Move ${row.exerciseName} down`}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openPicker(index)}
                    className="btn-icon h-8 w-8"
                    aria-label={`Swap ${row.exerciseName}`}
                    title="Swap exercise"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRow(index)}
                    className="btn-icon h-8 w-8 hover:border-rose-400/30 hover:bg-rose-400/[0.08] hover:text-rose-300"
                    aria-label={`Remove ${row.exerciseName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-[58px_74px_74px_64px_64px_80px]">
                <div>
                  <label className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint">
                    Sets
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={row.targetSets}
                    onChange={(event) =>
                      updateRow(index, {
                        targetSets: Number(event.target.value),
                      })
                    }
                    className={numberFieldClass}
                    aria-label={`${row.exerciseName} target sets`}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint">
                    Reps min
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={row.repsMin}
                    onChange={(event) =>
                      updateRow(index, { repsMin: Number(event.target.value) })
                    }
                    className={numberFieldClass}
                    aria-label={`${row.exerciseName} minimum reps`}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint">
                    Reps max
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={row.repsMax}
                    onChange={(event) =>
                      updateRow(index, { repsMax: Number(event.target.value) })
                    }
                    className={numberFieldClass}
                    aria-label={`${row.exerciseName} maximum reps`}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint">
                    RPE min
                  </label>
                  <select
                    value={row.rpeMin}
                    onChange={(event) =>
                      updateRow(index, { rpeMin: Number(event.target.value) })
                    }
                    className={cn(numberFieldClass, "appearance-none")}
                    aria-label={`${row.exerciseName} minimum RPE`}
                  >
                    {RPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {formatRpe(option)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint">
                    RPE max
                  </label>
                  <select
                    value={row.rpeMax}
                    onChange={(event) =>
                      updateRow(index, { rpeMax: Number(event.target.value) })
                    }
                    className={cn(numberFieldClass, "appearance-none")}
                    aria-label={`${row.exerciseName} maximum RPE`}
                  >
                    {RPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {formatRpe(option)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint">
                    Rest (s)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={600}
                    step={15}
                    value={row.restSeconds}
                    onChange={(event) =>
                      updateRow(index, {
                        restSeconds: Number(event.target.value),
                      })
                    }
                    className={numberFieldClass}
                    aria-label={`${row.exerciseName} rest seconds`}
                  />
                </div>
              </div>

              <div className="mt-3">
                <label
                  className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint"
                  htmlFor={`builder-notes-${index}`}
                >
                  Coaching cue for this slot
                </label>
                <input
                  id={`builder-notes-${index}`}
                  value={row.notes}
                  onChange={(event) =>
                    updateRow(index, { notes: event.target.value })
                  }
                  maxLength={500}
                  className="field h-9 px-3 text-[11px]"
                  placeholder={row.cues || "Optional execution note"}
                />
              </div>

              <p className="mt-2.5 font-mono text-[8.5px] uppercase tracking-wider text-faint">
                {row.targetSets} × {row.repsMin}–{row.repsMax} @ RPE{" "}
                {formatRpe(row.rpeMin)}–{formatRpe(row.rpeMax)}
              </p>
            </section>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.018] p-4 sm:flex-row sm:items-center">
        <p className="flex-1 text-[11px] leading-relaxed text-faint">
          Custom workouts are always available from the Programs page and keep
          their own progression history. You can edit targets any time.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openPicker(null)}
            className="btn-secondary h-10 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add exercise
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            className="btn-primary h-10 text-xs"
          >
            {saving && !startAfterSave ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save workout
          </button>
        </div>
      </div>

      {pickerOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPickerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="builder-picker-title"
            className="flex max-h-[88dvh] w-full max-w-lg animate-slide-up flex-col rounded-t-3xl border border-edge-strong bg-[#15181f] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[80vh] sm:rounded-3xl sm:pb-0"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.055] p-4 sm:p-5">
              <div>
                <p className="eyebrow">Exercise library</p>
                <h2
                  id="builder-picker-title"
                  className="mt-1 text-base font-semibold tracking-[-0.015em] text-ink"
                >
                  {swapIndex != null ? "Swap exercise" : "Add exercise"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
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
                  value={pickerQuery}
                  onChange={(event) => setPickerQuery(event.target.value)}
                  placeholder="Search the library…"
                  className="field h-10 pl-9 text-xs"
                  autoFocus
                  aria-label="Search exercises"
                />
              </div>
              <div className="scrollbar-none mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
                {["All", ...MUSCLE_GROUPS].map((muscle) => {
                  const active = pickerMuscle === muscle;
                  const color =
                    muscle === "All"
                      ? "#22D3EE"
                      : MUSCLE_META[muscle as keyof typeof MUSCLE_META].color;
                  return (
                    <button
                      key={muscle}
                      type="button"
                      onClick={() => setPickerMuscle(muscle)}
                      className={cn(
                        "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium transition",
                        active
                          ? "text-ink"
                          : "border-white/[0.07] text-faint hover:text-muted"
                      )}
                      style={
                        active
                          ? {
                              borderColor: `${color}40`,
                              backgroundColor: `${color}10`,
                            }
                          : undefined
                      }
                    >
                      {muscle}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2.5 sm:p-3">
              {pickerExercises.length === 0 ? (
                <div className="py-12 text-center">
                  <Dumbbell className="mx-auto h-5 w-5 text-white/15" />
                  <p className="mt-2 text-xs text-faint">
                    No exercises match this filter.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {pickerExercises.map((exercise) => {
                    const alreadyUsed = usedIds.has(exercise.id);
                    return (
                      <button
                        key={exercise.id}
                        type="button"
                        onClick={() => chooseExercise(exercise)}
                        disabled={alreadyUsed && swapIndex == null}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition",
                          alreadyUsed && swapIndex == null
                            ? "cursor-not-allowed opacity-40"
                            : "hover:bg-white/[0.045]"
                        )}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              MUSCLE_META[
                                exercise.muscleGroup as keyof typeof MUSCLE_META
                              ]?.color ?? "#64748b",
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
                        {alreadyUsed && swapIndex == null ? (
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
      )}
    </div>
  );
}

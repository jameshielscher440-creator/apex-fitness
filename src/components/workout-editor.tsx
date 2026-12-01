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
  Info,
  Loader2,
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
import type {
  ExerciseOption,
  WorkoutEditorData,
  WorkoutEditorRow,
} from "@/lib/types";
import { cn, formatRpe, formatWeight, relativeDayLabel } from "@/lib/utils";

type PickerMode = { type: "add" } | { type: "swap"; index: number } | null;

function restLabel(seconds: number) {
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

const numberFieldClass =
  "h-9 w-full rounded-lg border border-white/[0.08] bg-[#0f1217] px-2 text-center font-mono text-[12px] tabular-nums text-ink outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/10";

export function WorkoutEditor({ data }: { data: WorkoutEditorData }) {
  const router = useRouter();
  const { saveWorkout, deleteWorkout } = useApex();
  const [name, setName] = useState(data.workout.name);
  const [focus, setFocus] = useState(data.workout.focus);
  const [notes, setNotes] = useState(data.workout.notes);
  const [rows, setRows] = useState<WorkoutEditorRow[]>(data.rows);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState<PickerMode>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerMuscle, setPickerMuscle] = useState<string>("All");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const usedIds = useMemo(() => new Set(rows.map((row) => row.exerciseId)), [rows]);

  useEffect(() => {
    if (!picker && !deleteOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPicker(null);
        setDeleteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [picker, deleteOpen]);

  const pickerExercises = useMemo(() => {
    const query = pickerQuery.trim().toLowerCase();
    const currentId =
      picker?.type === "swap" ? rows[picker.index]?.exerciseId : null;
    return data.exercises.filter((exercise) => {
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
  }, [data.exercises, picker, pickerMuscle, pickerQuery, rows]);

  function markDirty() {
    if (!dirty) setDirty(true);
  }

  function updateRow(index: number, patch: Partial<WorkoutEditorRow>) {
    setRows((prev) =>
      prev.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row
      )
    );
    markDirty();
  }

  function move(index: number, direction: -1 | 1) {
    setRows((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    markDirty();
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index));
    markDirty();
  }

  function openPicker(mode: PickerMode) {
    if (mode?.type === "swap") {
      setPickerMuscle(rows[mode.index]?.muscleGroup ?? "All");
    } else {
      setPickerMuscle("All");
    }
    setPickerQuery("");
    setPicker(mode);
  }

  function chooseExercise(exercise: ExerciseOption) {
    if (!picker) return;
    if (picker.type === "swap") {
      const index = picker.index;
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
      setRows((prev) => [
        ...prev,
        {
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
        },
      ]);
      toast(`${exercise.name} added.`, "success");
    }
    markDirty();
    setPicker(null);
  }

  function handleSave() {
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
    try {
      const result = saveWorkout(data.workout.id, {
        name,
        focus,
        notes,
        rows: rows.map((row) => ({
          id: row.id,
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
        toast(result.error ?? "Could not save the workout.", "error");
        setSaving(false);
        return;
      }
      toast("Workout saved.", "success");
      router.push(`/programs/view?id=${result.value.programId}`);
    } catch {
      toast("Could not save the workout.", "error");
      setSaving(false);
    }
  }

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    try {
      const result = deleteWorkout(data.workout.id);
      if (!result.ok || !result.value) {
        toast(result.error ?? "Could not delete the workout.", "error");
        setDeleting(false);
        return;
      }
      toast("Workout deleted.", "info");
      router.push(`/programs/view?id=${result.value.programId}`);
    } catch {
      toast("Could not delete the workout.", "error");
      setDeleting(false);
    }
  }

  const totalSets = rows.reduce((sum, row) => sum + row.targetSets, 0);

  return (
    <div>
      <Link
        href={`/programs/view?id=${data.workout.programId}`}
        className="mb-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {data.workout.programName}
      </Link>

      <PageHeader
        eyebrow={data.workout.isProgramCustom ? "Custom workout" : "Edit session"}
        title={data.workout.name || "Untitled workout"}
        description="Set the prescription, swap movements from the library, and order exercises for the gym."
        actions={
          <>
            {dirty ? (
              <span className="chip border-amber-300/20 bg-amber-300/[0.06] text-amber-200">
                Unsaved changes
              </span>
            ) : (
              <span className="chip border-white/[0.07] bg-white/[0.02] text-faint">
                Saved
              </span>
            )}
            <Link
              href={`/programs/view?id=${data.workout.programId}`}
              className="btn-ghost h-10 text-xs"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || rows.length === 0}
              className="btn-primary h-10 text-xs"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save changes
            </button>
          </>
        }
      />

      <section className="card mb-5 p-4 sm:p-5">
        <p className="eyebrow mb-3">Session details</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[10px] text-faint" htmlFor="workout-name">
              Workout name
            </label>
            <input
              id="workout-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                markDirty();
              }}
              maxLength={80}
              className="field"
              placeholder="e.g. Upper C"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[10px] text-faint" htmlFor="workout-focus">
              Focus
            </label>
            <input
              id="workout-focus"
              value={focus}
              onChange={(event) => {
                setFocus(event.target.value);
                markDirty();
              }}
              maxLength={80}
              className="field"
              placeholder="e.g. Chest · Back · Arms"
            />
          </div>
        </div>
        <div className="mt-3">
          <label className="mb-1.5 block text-[10px] text-faint" htmlFor="workout-notes">
            Session note
          </label>
          <input
            id="workout-notes"
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              markDirty();
            }}
            maxLength={500}
            className="field"
            placeholder="A cue or intent for this session."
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
          onClick={() => openPicker({ type: "add" })}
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
            This session has no exercises
          </p>
          <p className="mt-1 text-xs text-faint">
            Pull movements from the categorized library to build it out.
          </p>
          <button
            type="button"
            onClick={() => openPicker({ type: "add" })}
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
                  <p className="mt-1 text-[10px] text-faint">
                    {row.equipment}
                  </p>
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
                    onClick={() => openPicker({ type: "swap", index })}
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
                    title="Remove exercise"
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

              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8.5px] uppercase tracking-wider text-faint">
                <span>
                  {row.targetSets} × {row.repsMin}–{row.repsMax} @ RPE{" "}
                  {formatRpe(row.rpeMin)}–{formatRpe(row.rpeMax)}
                </span>
                <span>·</span>
                <span>{restLabel(row.restSeconds)} rest</span>
              </div>

              <div className="mt-3">
                <label
                  className="mb-1 block font-mono text-[8px] uppercase tracking-wider text-faint"
                  htmlFor={`notes-${index}`}
                >
                  Coaching cue for this slot
                </label>
                <input
                  id={`notes-${index}`}
                  value={row.notes}
                  onChange={(event) =>
                    updateRow(index, { notes: event.target.value })
                  }
                  maxLength={500}
                  className="field h-9 px-3 text-[11px]"
                  placeholder={row.cues || "Optional execution note"}
                />
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.018] p-4 sm:flex-row sm:items-center">
        <p className="flex-1 text-[11px] leading-relaxed text-faint">
          Changes apply to future sessions. Completed history keeps the loads and
          targets it was logged with.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openPicker({ type: "add" })}
            className="btn-secondary h-10 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add exercise
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || rows.length === 0}
            className="btn-primary h-10 text-xs"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save workout
          </button>
        </div>
      </div>

      {data.workout.isProgramCustom ? (
        <div className="mt-6 flex items-center justify-between rounded-xl border border-rose-400/[0.12] bg-rose-400/[0.02] px-4 py-3">
          <div>
            <p className="text-[11px] font-medium text-rose-100/80">
              Delete this workout
            </p>
            <p className="mt-0.5 text-[10px] text-faint">
              Completed sessions are preserved in your history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="btn h-9 border border-rose-400/20 bg-rose-400/[0.06] px-3 text-[11px] text-rose-200 hover:bg-rose-400/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      ) : (
        <p className="mt-6 flex items-center gap-1.5 text-[10px] text-white/20">
          <Info className="h-3 w-3" />
          Default program sessions can be edited but not deleted. Duplicate them
          as custom workouts if you want a separate variation.
        </p>
      )}

      {picker && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPicker(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="picker-title"
            className="flex max-h-[88dvh] w-full max-w-lg animate-slide-up flex-col rounded-t-3xl border border-edge-strong bg-[#15181f] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[80vh] sm:rounded-3xl sm:pb-0"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.055] p-4 sm:p-5">
              <div>
                <p className="eyebrow">Exercise library</p>
                <h2
                  id="picker-title"
                  className="mt-1 text-base font-semibold tracking-[-0.015em] text-ink"
                >
                  {picker.type === "swap" ? "Swap exercise" : "Add exercise"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPicker(null)}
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
                        disabled={alreadyUsed && picker.type === "add"}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition",
                          alreadyUsed && picker.type === "add"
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
                        {alreadyUsed && picker.type === "add" ? (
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

      {deleteOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDeleteOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm animate-slide-up rounded-2xl border border-rose-400/20 bg-[#15181f] p-5 shadow-2xl"
          >
            <h2 className="text-base font-semibold text-ink">
              Delete {data.workout.name}?
            </h2>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              This removes the workout from your program. Completed sessions stay
              in history with their original loads.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="btn-secondary h-10 flex-1 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="btn h-10 flex-1 bg-rose-400/15 text-xs text-rose-200 hover:bg-rose-400/20"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Delete workout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

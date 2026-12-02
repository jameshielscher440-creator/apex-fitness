"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { ExercisePickerDialog } from "@/components/exercise-picker-dialog";
import { PrescriptionControls, prescriptionSummary } from "@/components/workout-prescription-controls";
import { SessionMeta } from "@/components/session-meta";
import { WarmupEditor } from "@/components/warmup-editor";
import { toast } from "@/components/toast";
import { MuscleChip } from "@/components/ui/muscle-chip";
import { countWarmupSets, defaultWarmupFor } from "@/lib/warmup";
import type { ExerciseOption, WorkoutEditorRow } from "@/lib/types";

function blankRow(exercise: ExerciseOption, isFirst: boolean): WorkoutEditorRow {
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
    warmup: defaultWarmupFor(exercise, isFirst),
  };
}

export function WorkoutBuilder({ exercises }: { exercises: ExerciseOption[] }) {
  const router = useRouter();
  const { createWorkout, startWorkout } = useApex();
  const [name, setName] = useState("");
  const [focus, setFocus] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<WorkoutEditorRow[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [startAfterSave, setStartAfterSave] = useState(false);

  const usedIds = useMemo(() => new Set(rows.map((row) => row.exerciseId)), [rows]);
  const totalSets = rows.reduce((sum, row) => sum + row.targetSets, 0);
  const totalWarmups = countWarmupSets(rows);

  function updateRow(index: number, patch: Partial<WorkoutEditorRow>) {
    setRows((prev) =>
      prev.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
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
                warmup: defaultWarmupFor(exercise, index === 0),
              }
            : row,
        ),
      );
      toast(`Swapped in ${exercise.name}.`, "success");
    } else {
      setRows((prev) => [...prev, blankRow(exercise, prev.length === 0)]);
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
          warmup: row.warmup,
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
          "success",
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

  return (
    <div className="pb-24">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link
          href="/programs"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Programs & splits
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/programs" className="btn-ghost hidden h-8 px-2.5 text-[11px] sm:inline-flex">
            Cancel
          </Link>
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            className="btn-secondary h-8 px-2.5 text-[11px]"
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
            className="btn-primary h-8 px-3 text-[11px]"
          >
            {saving && startAfterSave ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3 w-3 fill-current" />
            )}
            Start
          </button>
        </div>
      </div>

      <SessionMeta
        name={name}
        onName={setName}
        focus={focus}
        onFocus={setFocus}
        notes={notes}
        onNotes={setNotes}
        eyebrow="Custom workout"
        namePlaceholder="Untitled workout"
        autoFocusName
      />

      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
            Programming
          </h2>
          <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint">
            {rows.length} exercises · {totalSets} working sets
            {totalWarmups ? ` · ${totalWarmups} warm-up` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSwapIndex(null);
            setPickerOpen(true);
          }}
          className="btn-secondary h-8 px-2.5 text-[11px]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-white/[0.08] px-6 py-12 text-center">
          <Dumbbell className="mx-auto h-6 w-6 text-white/15" />
          <p className="mt-3 text-sm font-medium text-ink">Start with your first movement</p>
          <p className="mt-1 text-xs text-faint">
            Pick from {exercises.length} exercises across nine muscle groups.
          </p>
          <button
            type="button"
            onClick={() => {
              setSwapIndex(null);
              setPickerOpen(true);
            }}
            className="btn-primary mt-4 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add exercise
          </button>
        </div>
      ) : (
        <div className="mt-3 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {rows.map((row, index) => (
            <section key={`${row.exerciseId}-${index}`} className="py-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 w-5 shrink-0 font-mono text-[10px] font-semibold tabular-nums text-white/30">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-[13.5px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                      {row.exerciseName}
                    </h3>
                    <MuscleChip muscle={row.muscleGroup} className="px-1.5 py-0.5 text-[8.5px]" />
                    <span className="font-mono text-[8.5px] uppercase tracking-wider text-faint">
                      {row.equipment}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    className="grid h-7 w-7 place-items-center rounded-md text-faint transition hover:bg-white/[0.06] hover:text-ink disabled:opacity-25"
                    aria-label={`Move ${row.exerciseName} up`}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === rows.length - 1}
                    className="grid h-7 w-7 place-items-center rounded-md text-faint transition hover:bg-white/[0.06] hover:text-ink disabled:opacity-25"
                    aria-label={`Move ${row.exerciseName} down`}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSwapIndex(index);
                      setPickerOpen(true);
                    }}
                    className="grid h-7 w-7 place-items-center rounded-md text-faint transition hover:bg-white/[0.06] hover:text-ink"
                    aria-label={`Swap ${row.exerciseName}`}
                    title="Swap exercise"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRow(index)}
                    className="grid h-7 w-7 place-items-center rounded-md text-faint transition hover:bg-rose-400/[0.08] hover:text-rose-300"
                    aria-label={`Remove ${row.exerciseName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 sm:pl-[30px]">
                <PrescriptionControls value={row} onChange={(patch) => updateRow(index, patch)} />
              </div>

              <div className="mt-2.5 rounded-md border border-white/[0.05] bg-white/[0.012] px-2.5 py-2 sm:ml-[30px]">
                <WarmupEditor
                  config={row.warmup}
                  onChange={(warmup) => updateRow(index, { warmup })}
                />
              </div>

              <div className="mt-2 flex items-center gap-2 sm:ml-[30px]">
                <MessageSquare className="h-3.5 w-3.5 shrink-0 text-white/20" />
                <input
                  value={row.notes}
                  onChange={(event) => updateRow(index, { notes: event.target.value })}
                  maxLength={500}
                  className="min-w-0 flex-1 bg-transparent text-[11px] text-muted outline-none placeholder:text-white/22"
                  placeholder={row.cues || "Coaching cue for this slot"}
                  aria-label={`${row.exerciseName} coaching cue`}
                />
                <span className="hidden shrink-0 font-mono text-[8.5px] uppercase tracking-wider text-faint sm:block">
                  {prescriptionSummary(row)}
                </span>
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
        <p className="text-[10.5px] leading-relaxed text-faint">
          Custom workouts live in Programs and keep their own progression history.
        </p>
        <button
          type="button"
          onClick={() => handleSave(false)}
          disabled={saving}
          className="btn-primary h-9 shrink-0 px-3 text-[11px]"
        >
          {saving && !startAfterSave ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          Save workout
        </button>
      </div>

      <ExercisePickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        mode={swapIndex != null ? "swap" : "add"}
        exercises={exercises}
        usedIds={usedIds}
        currentId={swapIndex != null ? rows[swapIndex]?.exerciseId : null}
        currentExercise={
          swapIndex != null
            ? { name: rows[swapIndex]?.exerciseName ?? "", movementPattern: null }
            : null
        }
        onChoose={chooseExercise}
      />
    </div>
  );
}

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
  Info,
  Loader2,
  MessageSquare,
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
import type { ExerciseOption, WorkoutEditorData, WorkoutEditorRow } from "@/lib/types";
import { cn } from "@/lib/utils";

type PickerMode = { type: "add" } | { type: "swap"; index: number } | null;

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
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const usedIds = useMemo(() => new Set(rows.map((row) => row.exerciseId)), [rows]);
  const totalSets = rows.reduce((sum, row) => sum + row.targetSets, 0);
  const totalWarmups = countWarmupSets(rows);

  function markDirty() {
    if (!dirty) setDirty(true);
  }

  function updateRow(index: number, patch: Partial<WorkoutEditorRow>) {
    setRows((prev) =>
      prev.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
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
                warmup: defaultWarmupFor(exercise, index === 0),
              }
            : row,
        ),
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
          warmup: defaultWarmupFor(exercise, prev.length === 0),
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
          warmup: row.warmup,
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

  return (
    <div className="pb-24">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link
          href={`/programs/view?id=${data.workout.programId}`}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {data.workout.programName}
        </Link>
        <div className="flex items-center gap-2">
          {dirty ? (
            <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-amber-200/80">
              Unsaved
            </span>
          ) : (
            <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
              Saved
            </span>
          )}
          <Link
            href={`/programs/view?id=${data.workout.programId}`}
            className="btn-ghost hidden h-8 px-2.5 text-[11px] sm:inline-flex"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || rows.length === 0}
            className="btn-primary h-8 px-3 text-[11px]"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </button>
        </div>
      </div>

      <SessionMeta
        name={name}
        onName={(value) => {
          setName(value);
          markDirty();
        }}
        focus={focus}
        onFocus={(value) => {
          setFocus(value);
          markDirty();
        }}
        notes={notes}
        onNotes={(value) => {
          setNotes(value);
          markDirty();
        }}
        eyebrow={data.workout.isProgramCustom ? "Custom workout" : "Edit session"}
        namePlaceholder="Untitled workout"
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
          onClick={() => setPicker({ type: "add" })}
          className="btn-secondary h-8 px-2.5 text-[11px]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-white/[0.08] px-6 py-12 text-center">
          <Dumbbell className="mx-auto h-6 w-6 text-white/15" />
          <p className="mt-3 text-sm font-medium text-ink">This session has no exercises</p>
          <p className="mt-1 text-xs text-faint">
            Pull movements from the library to build the sheet.
          </p>
          <button
            type="button"
            onClick={() => setPicker({ type: "add" })}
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
                    onClick={() => setPicker({ type: "swap", index })}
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
                    title="Remove exercise"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 pl-0 sm:pl-[30px]">
                <PrescriptionControls
                  value={row}
                  onChange={(patch) => updateRow(index, patch)}
                />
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
          Changes apply to future sessions. History keeps the loads it was logged with.
        </p>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || rows.length === 0}
          className="btn-primary h-9 shrink-0 px-3 text-[11px]"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          Save workout
        </button>
      </div>

      {data.workout.isProgramCustom ? (
        <div className="mt-6 flex items-center justify-between border-t border-rose-400/[0.12] pt-3">
          <div>
            <p className="text-[11px] font-medium text-rose-100/80">Delete this workout</p>
            <p className="mt-0.5 text-[10px] text-faint">
              Completed sessions are preserved in your history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="btn h-8 border border-rose-400/20 bg-rose-400/[0.06] px-2.5 text-[10.5px] text-rose-200 hover:bg-rose-400/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      ) : (
        <p className="mt-6 flex items-center gap-1.5 text-[10px] text-white/20">
          <Info className="h-3 w-3" />
          Default sessions can be edited but not deleted.
        </p>
      )}

      <ExercisePickerDialog
        open={picker !== null}
        onClose={() => setPicker(null)}
        mode={picker?.type === "swap" ? "swap" : "add"}
        exercises={data.exercises}
        usedIds={usedIds}
        currentId={picker?.type === "swap" ? rows[picker.index]?.exerciseId : null}
        currentExercise={
          picker?.type === "swap"
            ? {
                name: rows[picker.index]?.exerciseName ?? "",
                movementPattern: null,
              }
            : null
        }
        onChoose={chooseExercise}
      />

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
              This removes the workout from your program. Completed sessions stay in history.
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
                className={cn("btn h-10 flex-1 bg-rose-400/15 text-xs text-rose-200 hover:bg-rose-400/20")}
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

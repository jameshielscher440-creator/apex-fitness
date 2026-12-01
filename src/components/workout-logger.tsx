"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Dumbbell,
  Info,
  Loader2,
  LogOut,
  Plus,
  Timer,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { RestTimer, type RestTimerState } from "@/components/rest-timer";
import { toast } from "@/components/toast";
import { primeAudio } from "@/lib/sound";
import { doubleProgressionGuidance } from "@/lib/double-progression";
import { ExerciseInfoPanel } from "@/components/exercise-info-panel";
import { WarmupRamp } from "@/components/warmup-ramp";
import { MUSCLE_META, RPE_OPTIONS, type MuscleGroup } from "@/lib/constants";
import type {
  ActiveExerciseData,
  ActiveSessionData,
  ActiveSetLog,
  PreviousSet,
} from "@/lib/types";
import {
  cn,
  epley1RM,
  formatDateLong,
  formatElapsed,
  formatNumber,
  formatRpe,
  formatTimer,
  formatTonnage,
  formatWeight,
} from "@/lib/utils";

interface Draft {
  weight: string;
  reps: string;
  rpe: number;
  isWarmup: boolean;
}

interface RowView {
  key: string;
  setNumber: number;
  log: ActiveSetLog | null;
  isWarmup: boolean;
  previousSet: PreviousSet | null;
  suggestion: { weight: string; reps: string; rpe: number };
}

function formatRest(seconds: number) {
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function signedPercent(value: number | null) {
  if (value == null) return "—";
  const rounded = Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

export function WorkoutLogger({ session }: { session: ActiveSessionData }) {
  const router = useRouter();
  const { logSet, deleteSetLog, toggleSetWarmup, finishSession, discardSession } = useApex();
  const [exercises, setExercises] = useState(session.exercises);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [extraRows, setExtraRows] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const exercise of session.exercises) {
      const maxSet = exercise.logs.reduce(
        (max, log) => Math.max(max, log.setNumber),
        0
      );
      initial[exercise.workoutExerciseId] = Math.max(
        0,
        maxSet - exercise.targetSets
      );
    }
    return initial;
  });
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [warmupPendingKey, setWarmupPendingKey] = useState<string | null>(null);
  const [rest, setRest] = useState<RestTimerState | null>(null);
  const [timerLoaded, setTimerLoaded] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundLoaded, setSoundLoaded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [discardArmed, setDiscardArmed] = useState(false);

  const storageKey = `loadline:rest:${session.id}`;

  /* Elapsed time -------------------------------------------------- */
  useEffect(() => {
    const started = new Date(session.startedAt).getTime();
    const update = () =>
      setElapsed(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [session.startedAt]);

  /* Sound preference --------------------------------------------- */
  useEffect(() => {
    try {
      if (window.localStorage.getItem("loadline:sound") === "off") {
        setSoundEnabled(false);
      }
    } catch {
      /* ignore */
    }
    setSoundLoaded(true);
  }, []);

  useEffect(() => {
    if (!soundLoaded) return;
    try {
      window.localStorage.setItem(
        "loadline:sound",
        soundEnabled ? "on" : "off"
      );
    } catch {
      /* ignore */
    }
  }, [soundEnabled, soundLoaded]);

  /* Rest timer persistence --------------------------------------- */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as RestTimerState;
        if (
          parsed &&
          typeof parsed.endsAt === "number" &&
          typeof parsed.duration === "number" &&
          typeof parsed.label === "string" &&
          parsed.endsAt > Date.now() - 60_000
        ) {
          setRest(parsed);
        } else {
          window.localStorage.removeItem(storageKey);
        }
      }
    } catch {
      /* ignore */
    }
    setTimerLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!timerLoaded) return;
    try {
      if (rest) {
        window.localStorage.setItem(storageKey, JSON.stringify(rest));
      } else {
        window.localStorage.removeItem(storageKey);
      }
    } catch {
      /* ignore */
    }
  }, [rest, storageKey, timerLoaded]);

  /* Finish modal behaviour --------------------------------------- */
  useEffect(() => {
    if (!finishOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFinishOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [finishOpen]);

  const summary = useMemo(() => {
    const allLogs = exercises.flatMap((exercise) => exercise.logs);
    const workingLogs = allLogs.filter((log) => !log.isWarmup);
    const targetSets = exercises.reduce(
      (sum, exercise) => sum + exercise.targetSets,
      0
    );
    const completedExercises = exercises.filter((exercise) => {
      const working = exercise.logs.filter((log) => !log.isWarmup);
      return working.length >= exercise.targetSets;
    }).length;
    return {
      workingLogs,
      workingSets: workingLogs.length,
      warmupSets: allLogs.length - workingLogs.length,
      targetSets,
      tonnage: Math.round(
        workingLogs.reduce((sum, log) => sum + log.weight * log.reps, 0)
      ),
      prs: workingLogs.filter((log) => log.isPr).length,
      completedExercises,
      progress:
        targetSets > 0
          ? Math.min(100, Math.round((workingLogs.length / targetSets) * 100))
          : 0,
    };
  }, [exercises]);

  function bumpExtraRows(workoutExerciseId: string) {
    setExtraRows((prev) => ({
      ...prev,
      [workoutExerciseId]: (prev[workoutExerciseId] ?? 0) + 1,
    }));
  }

  function addSet(exercise: ActiveExerciseData) {
    bumpExtraRows(exercise.workoutExerciseId);
  }

  function suggestionFor(exercise: ActiveExerciseData, workingIndex: number) {
    const previousSets = exercise.previous?.sets ?? [];
    const previous =
      previousSets.length > 0
        ? previousSets[Math.min(workingIndex, previousSets.length - 1)]
        : null;
    const lastCurrent = [...exercise.logs]
      .filter((log) => !log.isWarmup)
      .sort((a, b) => a.setNumber - b.setNumber)
      .at(-1);
    const weight = lastCurrent?.weight ?? previous?.weight;
    const reps = lastCurrent?.reps ?? previous?.reps ?? exercise.repsMin;
    const rpe =
      lastCurrent?.rpe ?? previous?.rpe ?? exercise.rpeMin;
    return {
      weight: weight == null ? "" : String(weight),
      reps: String(reps),
      rpe,
    };
  }

  function buildRows(exercise: ActiveExerciseData): RowView[] {
    const maxLogged = exercise.logs.reduce(
      (max, log) => Math.max(max, log.setNumber),
      0
    );
    const extra = extraRows[exercise.workoutExerciseId] ?? 0;
    const rowCount = Math.max(exercise.targetSets + extra, maxLogged);
    const previousSets = exercise.previous?.sets ?? [];
    let workingIndex = 0;
    const rows: RowView[] = [];

    for (let index = 0; index < rowCount; index++) {
      const setNumber = index + 1;
      const key = `${exercise.workoutExerciseId}:${setNumber}`;
      const log =
        exercise.logs.find((item) => item.setNumber === setNumber) ?? null;
      const draft = drafts[key];
      const isWarmup = log?.isWarmup ?? draft?.isWarmup ?? false;
      const previousSet =
        previousSets.length > 0
          ? previousSets[Math.min(workingIndex, previousSets.length - 1)]
          : null;
      const suggestion = suggestionFor(exercise, workingIndex);
      rows.push({
        key,
        setNumber,
        log,
        isWarmup,
        previousSet,
        suggestion,
      });
      if (!isWarmup) workingIndex += 1;
    }
    return rows;
  }

  function updateDraft(row: RowView, patch: Partial<Draft>) {
    setDrafts((prev) => {
      const base = prev[row.key] ?? {
        weight: row.suggestion.weight,
        reps: row.suggestion.reps,
        rpe: row.suggestion.rpe,
        isWarmup: row.isWarmup,
      };
      return { ...prev, [row.key]: { ...base, ...patch } };
    });
  }

  function toggleWarmup(exercise: ActiveExerciseData, row: RowView) {
    if (row.log) {
      if (warmupPendingKey) return;
      setWarmupPendingKey(row.key);
      try {
        const next = !row.isWarmup;
        const result = toggleSetWarmup(row.log.id, next);
        if (!result.ok) {
          toast(result.error, "error");
          return;
        }
        setExercises((prev) =>
          prev.map((item) =>
            item.workoutExerciseId === exercise.workoutExerciseId
              ? {
                  ...item,
                  logs: item.logs.map((log) =>
                    log.id === result.log.id
                      ? {
                          ...log,
                          isWarmup: result.log.isWarmup,
                          isPr: result.log.isPr,
                        }
                      : log
                  ),
                }
              : item
          )
        );
        if (next) bumpExtraRows(exercise.workoutExerciseId);
      } catch {
        toast("Could not update the set type.", "error");
      } finally {
        setWarmupPendingKey(null);
      }
      return;
    }

    const next = !row.isWarmup;
    setDrafts((prev) => {
      const base = prev[row.key] ?? {
        weight: row.suggestion.weight,
        reps: row.suggestion.reps,
        rpe: row.suggestion.rpe,
        isWarmup: row.isWarmup,
      };
      return { ...prev, [row.key]: { ...base, isWarmup: next } };
    });
    if (next) bumpExtraRows(exercise.workoutExerciseId);
  }

  function copyPrevious(exercise: ActiveExerciseData, row: RowView) {
    if (row.log || !row.previousSet) return;
    const previous = row.previousSet;
    setDrafts((prev) => {
      const base = prev[row.key] ?? {
        weight: row.suggestion.weight,
        reps: row.suggestion.reps,
        rpe: row.suggestion.rpe,
        isWarmup: row.isWarmup,
      };
      return {
        ...prev,
        [row.key]: {
          ...base,
          weight: String(previous.weight),
          reps: String(previous.reps),
          rpe: previous.rpe ?? exercise.rpeMin,
        },
      };
    });
  }

  function startRest(seconds: number, label: string) {
    const duration = Math.max(15, seconds);
    setRest({
      endsAt: Date.now() + duration * 1000,
      duration,
      label,
    });
  }

  function adjustRest(seconds: number) {
    setRest((prev) =>
      prev
        ? {
            ...prev,
            endsAt: prev.endsAt + seconds * 1000,
            duration: Math.max(15, prev.duration + seconds),
          }
        : prev
    );
  }

  function completeSet(exercise: ActiveExerciseData, row: RowView) {
    if (row.log) {
      if (pendingKey) return;
      setPendingKey(row.key);
      try {
        const result = deleteSetLog(row.log.id);
        if (!result.ok) {
          toast(result.error ?? "Could not remove the set.", "error");
          return;
        }
        setExercises((prev) =>
          prev.map((item) =>
            item.workoutExerciseId === exercise.workoutExerciseId
              ? {
                  ...item,
                  logs: item.logs.filter((log) => log.id !== row.log?.id),
                }
              : item
          )
        );
        toast(`Set ${row.setNumber} removed.`, "info");
      } catch {
        toast("Could not remove the set.", "error");
      } finally {
        setPendingKey(null);
      }
      return;
    }

    const draft = drafts[row.key];
    const weightText = draft?.weight ?? row.suggestion.weight;
    const repsText = draft?.reps ?? row.suggestion.reps;
    const weight = Number(weightText);
    const reps = Math.round(Number(repsText));
    if (weightText.trim() === "" || !Number.isFinite(weight) || weight < 0) {
      toast("Enter a weight before completing the set.", "error");
      return;
    }
    if (!Number.isFinite(reps) || reps < 1) {
      toast("Enter at least one rep.", "error");
      return;
    }
    const rpe = draft?.rpe ?? row.suggestion.rpe;
    const isWarmup = row.isWarmup;

    primeAudio();
    setPendingKey(row.key);
    try {
      const result = logSet({
        sessionId: session.id,
        exerciseId: exercise.exerciseId,
        setNumber: row.setNumber,
        weight,
        reps,
        rpe,
        isWarmup,
      });
      if (!result.ok) {
        toast(result.error ?? "Could not save the set.", "error");
        return;
      }
      setExercises((prev) =>
        prev.map((item) =>
          item.workoutExerciseId === exercise.workoutExerciseId
            ? {
                ...item,
                logs: [
                  ...item.logs.filter(
                    (log) => log.setNumber !== row.setNumber
                  ),
                  result.log,
                ].sort((a, b) => a.setNumber - b.setNumber),
              }
            : item
        )
      );
      setDrafts((prev) => ({
        ...prev,
        [row.key]: {
          weight: String(result.log.weight),
          reps: String(result.log.reps),
          rpe: result.log.rpe ?? rpe,
          isWarmup: result.log.isWarmup,
        },
      }));
      startRest(exercise.restSeconds, exercise.name);
      if (result.isPr) {
        toast(
          `New estimated 1RM on ${exercise.name}: ${result.e1rm.toFixed(1)} kg.`,
          "success"
        );
      }
    } catch {
      toast("Could not save the set. Try again.", "error");
    } finally {
      setPendingKey(null);
    }
  }

  function openFinish() {
    setDiscardArmed(false);
    setFinishOpen(true);
  }

  function handleFinish() {
    if (summary.workingSets === 0) {
      toast("Log at least one working set before finishing.", "error");
      return;
    }
    setFinishing(true);
    try {
      const result = finishSession(session.id);
      if (!result.ok) {
        toast(result.error ?? "Could not finish the session.", "error");
        setFinishing(false);
        return;
      }
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
      toast("Session saved. That's another one in the books.", "success");
      router.push(`/history/view?id=${session.id}`);
    } catch {
      toast("Could not finish the session.", "error");
      setFinishing(false);
    }
  }

  function handleDiscard() {
    setDiscarding(true);
    try {
      const result = discardSession(session.id);
      if (!result.ok) {
        toast(result.error ?? "Could not discard the session.", "error");
        setDiscarding(false);
        return;
      }
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
      toast("Session discarded.", "info");
      router.push("/");
    } catch {
      toast("Could not discard the session.", "error");
      setDiscarding(false);
    }
  }

  const startedDate = new Date(session.startedAt);
  const startedTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(startedDate);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0d0f12]/90 pt-[env(safe-area-inset-top)] backdrop-blur-2xl">
        <div className="mx-auto flex h-[68px] w-full max-w-4xl items-center gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="btn-icon h-10 w-10 shrink-0"
            aria-label="Exit workout. Your session stays active."
            title="Exit — the session stays active"
          >
            <X className="h-4 w-4" />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-50" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-faint">
                Live session
              </span>
              <span className="h-2.5 w-px bg-white/10 sm:hidden" />
              <span className="font-mono text-[10px] tabular-nums text-muted sm:hidden">
                {formatElapsed(elapsed)}
              </span>
            </div>
            <h1 className="truncate text-[15px] font-semibold leading-tight tracking-[-0.015em] text-ink sm:text-base">
              {session.name}
            </h1>
          </div>

          <div className="hidden flex-col items-end sm:flex">
            <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-faint">
              Elapsed
            </span>
            <span className="font-mono text-[13px] font-medium tabular-nums text-ink">
              {formatElapsed(elapsed)}
            </span>
          </div>

          <button
            type="button"
            onClick={openFinish}
            className="btn-primary h-10 shrink-0 px-3.5 text-xs"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
            Finish
          </button>
        </div>
        <div className="h-[2px] w-full bg-white/[0.045]">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-cyan-300 transition-[width] duration-500"
            style={{ width: `${summary.progress}%` }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">In the gym</p>
            <p className="mt-1.5 text-[13px] text-muted">
              {session.focus ?? "Training session"} ·{" "}
              {formatDateLong(startedDate)} · started {startedTime}
            </p>
          </div>
          <span className="chip border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-300">
            <CheckCircle2 className="h-3 w-3" />
            All sets autosave
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-edge bg-panel/80 px-3 py-3.5">
            <div className="flex items-center justify-between gap-1">
              <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                Working sets
              </p>
              <Dumbbell className="hidden h-3 w-3 text-white/20 sm:block" />
            </div>
            <p className="mt-2 font-mono text-[22px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-ink">
              {summary.workingSets}
              <span className="text-[12px] font-normal text-faint">
                /{summary.targetSets}
              </span>
            </p>
            <p className="mt-1.5 font-mono text-[8px] uppercase tracking-wider text-faint">
              {summary.warmupSets} warm-up
              {summary.warmupSets === 1 ? "" : "s"}
            </p>
          </div>
          <div className="rounded-xl border border-edge bg-panel/80 px-3 py-3.5">
            <div className="flex items-center justify-between gap-1">
              <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                Tonnage
              </p>
              <TrendingUp className="hidden h-3 w-3 text-white/20 sm:block" />
            </div>
            <p className="mt-2 truncate font-mono text-[22px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-ink">
              {formatTonnage(summary.tonnage)}
            </p>
            <p className="mt-1.5 font-mono text-[8px] uppercase tracking-wider text-faint">
              Working volume
            </p>
          </div>
          <div className="rounded-xl border border-edge bg-panel/80 px-3 py-3.5">
            <div className="flex items-center justify-between gap-1">
              <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                PR sets
              </p>
              <Trophy className="hidden h-3 w-3 text-amber-300/50 sm:block" />
            </div>
            <p className="mt-2 font-mono text-[22px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-ink">
              {summary.prs}
            </p>
            <p className="mt-1.5 font-mono text-[8px] uppercase tracking-wider text-faint">
              {summary.completedExercises}/{exercises.length} exercises done
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {exercises.map((exercise, exerciseIndex) => {
            const rows = buildRows(exercise);
            const working = exercise.logs.filter((log) => !log.isWarmup);
            const volume = working.reduce(
              (sum, log) => sum + log.weight * log.reps,
              0
            );
            const bestE1rm = working.reduce(
              (max, log) => Math.max(max, epley1RM(log.weight, log.reps)),
              0
            );
            const previous = exercise.previous;
            const beatsVolume = Boolean(
              previous && working.length > 0 && volume > previous.volume
            );
            const beatsE1rm = Boolean(
              previous && bestE1rm > previous.bestE1rm + 0.01
            );
            const beating = beatsVolume || beatsE1rm;
            const volumeDelta =
              previous && previous.volume > 0
                ? ((volume - previous.volume) / previous.volume) * 100
                : null;
            const exercisePrs = working.filter((log) => log.isPr).length;
            const progression = doubleProgressionGuidance(exercise, working);
            const muscleColor =
              MUSCLE_META[exercise.muscleGroup as MuscleGroup]?.color ??
              "#64748b";

            return (
              <section
                key={exercise.workoutExerciseId}
                className={cn(
                  "animate-fade-up overflow-hidden rounded-2xl border bg-panel/90",
                  beating
                    ? "border-emerald-400/25 shadow-[0_0_36px_-24px_rgba(74,222,128,0.55)]"
                    : "border-edge"
                )}
              >
                <div className="border-b border-white/[0.055] p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <div
                      className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border font-mono text-[10px]"
                      style={{
                        color: muscleColor,
                        borderColor: `${muscleColor}30`,
                        backgroundColor: `${muscleColor}12`,
                      }}
                    >
                      {String(exerciseIndex + 1).padStart(2, "0")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-ink">
                          {exercise.name}
                        </h2>
                        <span
                          className="hidden rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider sm:inline-flex"
                          style={{
                            color: muscleColor,
                            borderColor: `${muscleColor}28`,
                            backgroundColor: `${muscleColor}10`,
                          }}
                        >
                          {exercise.muscleGroup}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[10px] tracking-wide text-faint">
                        {exercise.targetSets} × {exercise.repsMin}–
                        {exercise.repsMax} @ RPE {formatRpe(exercise.rpeMin)}–
                        {formatRpe(exercise.rpeMax)} ·{" "}
                        {formatRest(exercise.restSeconds)} rest
                      </p>
                      {exercise.coachNotes && (
                        <p className="mt-2 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-white/45">
                          <Info className="mt-0.5 h-3 w-3 shrink-0 text-accent/50" />
                          {exercise.coachNotes}
                        </p>
                      )}
                      <WarmupRamp workingWeight={Number(rows[0]?.suggestion.weight || 0)} workingReps={Number(rows[0]?.suggestion.reps || exercise.repsMin)} />
                    </div>
                    <div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
                      <span className="font-mono text-[9px] tabular-nums text-faint">
                        <span className="text-ink">{working.length}</span> /{" "}
                        {exercise.targetSets} sets
                      </span>
                      <div className="flex gap-1">
                        {Array.from({ length: exercise.targetSets }).map(
                          (_, index) => (
                            <span
                              key={index}
                              className={cn(
                                "h-1 w-3.5 rounded-full transition-colors",
                                index < working.length
                                  ? "bg-accent"
                                  : "bg-white/[0.09]"
                              )}
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-0 sm:pl-11">
                    {previous ? (
                      <>
                        <span
                          className={cn(
                            "chip",
                            beating
                              ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300"
                              : "border-white/[0.07] bg-white/[0.025] text-faint"
                          )}
                        >
                          {beating ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : (
                            <TrendingDown className="h-3 w-3" />
                          )}
                          {working.length > 0
                            ? beating && beatsVolume
                              ? `Volume ${signedPercent(volumeDelta)} vs last`
                              : beating
                                ? "e1RM above last"
                                : `Volume ${signedPercent(volumeDelta)} vs last`
                            : `Last ${formatTonnage(previous.volume)}`}
                        </span>
                        {beating && beatsE1rm && (
                          <span className="chip border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300">
                            <TrendingUp className="h-3 w-3" />
                            e1RM up
                          </span>
                        )}
                        {exercisePrs > 0 && (
                          <span className="chip border-amber-300/20 bg-amber-300/[0.07] text-amber-200">
                            <Trophy className="h-3 w-3" />
                            {exercisePrs} PR {exercisePrs === 1 ? "set" : "sets"}
                          </span>
                        )}
                        <span className="font-mono text-[8px] uppercase tracking-wider text-white/20">
                          prev vol {formatNumber(previous.volume)} kg
                        </span>
                      </>
                    ) : (
                      <span className="chip border-white/[0.07] bg-white/[0.02] text-faint">
                        First time logged — this is your baseline
                      </span>
                    )}
                  </div>

                  {progression ? (
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.04] px-2.5 py-2 text-[10.5px] leading-relaxed text-emerald-200/90">
                      <Info className="mt-0.5 h-3 w-3 shrink-0 text-emerald-300/70" />
                      <span><span className="font-semibold">Double progression:</span> {progression}</span>
                    </p>
                  ) : null}

                  <ExerciseInfoPanel exercise={exercise} />

                  <details className="group/cue mt-2.5 rounded-lg border border-white/[0.045] bg-white/[0.015]">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint transition hover:text-muted">
                      <ChevronDown className="h-3 w-3 transition-transform group-open/cue:rotate-180" />
                      Execution cue
                    </summary>
                    <p className="border-t border-white/[0.04] px-2.5 py-2 text-[11px] leading-relaxed text-muted">
                      {exercise.cues}
                    </p>
                  </details>
                </div>

                <div className="p-2.5 sm:p-4">
                  <div className="hidden grid-cols-[40px_112px_minmax(0,1fr)_64px_62px_44px] gap-2.5 px-2 pb-2 sm:grid">
                    <span className="table-label">Set</span>
                    <span className="table-label">Previous</span>
                    <span className="table-label">Weight (kg)</span>
                    <span className="table-label text-center">Reps</span>
                    <span className="table-label text-center">RPE</span>
                    <span className="table-label text-center">Done</span>
                  </div>

                  <div className="divide-y divide-white/[0.045] sm:divide-y-0">
                    {rows.map((row) => {
                      const draft = drafts[row.key];
                      const isPending = pendingKey === row.key;
                      const isWarmupPending = warmupPendingKey === row.key;
                      const weightValue = row.log
                        ? String(row.log.weight)
                        : (draft?.weight ?? row.suggestion.weight);
                      const repsValue = row.log
                        ? String(row.log.reps)
                        : (draft?.reps ?? row.suggestion.reps);
                      const rpeValue = row.log
                        ? (row.log.rpe ?? exercise.rpeMin)
                        : (draft?.rpe ?? row.suggestion.rpe);

                      return (
                        <div
                          key={row.key}
                          className={cn(
                            "grid grid-cols-[34px_1fr_44px] items-center gap-x-2 gap-y-2 rounded-lg px-1.5 py-3 transition-colors sm:grid-cols-[40px_112px_minmax(0,1fr)_64px_62px_44px] sm:gap-2.5 sm:px-2 sm:py-2",
                            row.isWarmup && "bg-amber-400/[0.025]",
                            row.log &&
                              !row.isWarmup &&
                              "bg-accent/[0.018]"
                          )}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "font-mono text-[11px] tabular-nums",
                                row.log ? "text-muted" : "text-faint"
                              )}
                            >
                              {row.setNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleWarmup(exercise, row)}
                              disabled={isWarmupPending || isPending}
                              aria-pressed={row.isWarmup}
                              aria-label={`Mark set ${row.setNumber} as warm-up`}
                              title={
                                row.isWarmup
                                  ? "Warm-up set (excluded from volume) — tap for working set"
                                  : "Tap to mark as warm-up"
                              }
                              className={cn(
                                "grid h-[17px] w-[17px] place-items-center rounded font-mono text-[8px] font-semibold transition disabled:opacity-50",
                                row.isWarmup
                                  ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/30"
                                  : "bg-white/[0.04] text-white/25 ring-1 ring-white/[0.06] hover:text-white/60"
                              )}
                            >
                              {isWarmupPending ? (
                                <Loader2 className="h-2.5 w-2.5 animate-spin" />
                              ) : (
                                "W"
                              )}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => copyPrevious(exercise, row)}
                            disabled={!row.previousSet || Boolean(row.log)}
                            title={
                              row.previousSet
                                ? "Copy last session's set"
                                : "No previous set"
                            }
                            className="min-w-0 truncate text-left font-mono text-[9.5px] tabular-nums text-faint transition enabled:hover:text-muted disabled:cursor-default sm:text-[10px]"
                          >
                            <span className="text-white/20 sm:hidden">prev </span>
                            {row.previousSet ? (
                              <>
                                {formatWeight(row.previousSet.weight)} ×{" "}
                                {row.previousSet.reps}
                                <span className="ml-1 text-white/20">
                                  @{formatRpe(row.previousSet.rpe)}
                                </span>
                              </>
                            ) : (
                              "—"
                            )}
                            {row.log?.isPr && (
                              <Trophy className="ml-1.5 inline h-3 w-3 text-amber-300" />
                            )}
                          </button>

                          <div className="col-span-3 row-start-2 flex min-w-0 items-center gap-1.5 sm:contents">
                            <div className="relative min-w-0 flex-[1.6] sm:w-full">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.5"
                                min="0"
                                value={weightValue}
                                onChange={(event) =>
                                  updateDraft(row, {
                                    weight: event.target.value,
                                  })
                                }
                                onFocus={(event) => event.currentTarget.select()}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter")
                                    void completeSet(exercise, row);
                                }}
                                disabled={Boolean(row.log) || isPending}
                                placeholder="kg"
                                aria-label={`Set ${row.setNumber} weight in kilograms`}
                                className={cn(
                                  "h-10 w-full rounded-lg border px-2.5 pr-7 font-mono text-[13px] tabular-nums outline-none transition",
                                  row.log
                                    ? "border-transparent bg-white/[0.035] text-white/75"
                                    : "border-white/[0.085] bg-[#0f1217] text-ink placeholder:text-white/20 focus:border-accent/50 focus:ring-2 focus:ring-accent/10"
                                )}
                              />
                              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[7.5px] uppercase text-white/20">
                                kg
                              </span>
                            </div>
                            <span className="text-[9px] text-white/20 sm:hidden">
                              ×
                            </span>
                            <input
                              type="number"
                              inputMode="numeric"
                              step="1"
                              min="1"
                              value={repsValue}
                              onChange={(event) =>
                                updateDraft(row, { reps: event.target.value })
                              }
                              onFocus={(event) => event.currentTarget.select()}
                              onKeyDown={(event) => {
                                if (event.key === "Enter")
                                  void completeSet(exercise, row);
                              }}
                              disabled={Boolean(row.log) || isPending}
                              placeholder="reps"
                              aria-label={`Set ${row.setNumber} reps`}
                              className={cn(
                                "h-10 w-[58px] shrink-0 rounded-lg border px-1 text-center font-mono text-[13px] tabular-nums outline-none transition sm:w-full",
                                row.log
                                  ? "border-transparent bg-white/[0.035] text-white/75"
                                  : "border-white/[0.085] bg-[#0f1217] text-ink placeholder:text-white/20 focus:border-accent/50 focus:ring-2 focus:ring-accent/10"
                              )}
                            />
                            <div className="relative w-[76px] shrink-0 sm:w-full">
                              <select
                                value={rpeValue}
                                onChange={(event) =>
                                  updateDraft(row, {
                                    rpe: Number(event.target.value),
                                  })
                                }
                                disabled={Boolean(row.log) || isPending}
                                aria-label={`Set ${row.setNumber} RPE`}
                                className={cn(
                                  "h-10 w-full appearance-none rounded-lg border pl-1.5 pr-5 text-center font-mono text-[11px] tabular-nums outline-none transition",
                                  row.log
                                    ? "border-transparent bg-white/[0.035] text-white/75"
                                    : "border-white/[0.085] bg-[#0f1217] text-ink focus:border-accent/50 focus:ring-2 focus:ring-accent/10"
                                )}
                              >
                                {RPE_OPTIONS.map((option) => (
                                  <option
                                    key={option}
                                    value={option}
                                    className="bg-[#14171e]"
                                  >
                                    {formatRpe(option)}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-white/25" />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => completeSet(exercise, row)}
                            disabled={isPending || isWarmupPending}
                            aria-label={
                              row.log
                                ? `Remove set ${row.setNumber}`
                                : `Complete set ${row.setNumber}`
                            }
                            title={
                              row.log ? "Tap to undo this set" : "Complete set"
                            }
                            className={cn(
                              "row-start-1 col-start-3 grid h-10 w-10 place-items-center justify-self-end rounded-lg border transition-all disabled:opacity-50 sm:col-start-6 sm:justify-self-auto",
                              row.log
                                ? "border-accent/30 bg-accent text-[#061114] shadow-[0_0_18px_-6px_rgba(34,211,238,0.65)]"
                                : "border-white/[0.09] bg-white/[0.03] text-white/30 hover:border-accent/40 hover:bg-accent/10 hover:text-accent"
                            )}
                          >
                            {isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4" strokeWidth={2.8} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => addSet(exercise)}
                    className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/[0.07] py-2 font-mono text-[9px] uppercase tracking-wider text-faint transition hover:border-accent/30 hover:bg-accent/[0.03] hover:text-accent"
                  >
                    <Plus className="h-3 w-3" />
                    Add set
                  </button>
                </div>
              </section>
            );
          })}
        </div>

        <div className="card mt-5 flex flex-col items-center gap-3 p-4 sm:flex-row sm:p-5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-400/15 bg-emerald-400/[0.06]">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-ink">
                Everything is saved locally.
              </p>
              <p className="mt-0.5 text-[10px] text-faint">
                {summary.workingSets} working sets ·{" "}
                {formatTonnage(summary.tonnage)} ·{" "}
                {formatTimer(elapsed)} elapsed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openFinish}
            className="btn-primary h-10 w-full text-xs sm:ml-auto sm:w-auto"
          >
            Finish session
          </button>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.14em] text-white/20">
          <LogOut className="h-3 w-3" />
          Exit any time — this session stays active until you finish
        </p>
      </main>

      {rest && (
        <RestTimer
          rest={rest}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((value) => !value)}
          onAdjust={adjustRest}
          onDismiss={() => setRest(null)}
        />
      )}

      {finishOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setFinishOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="finish-title"
            className="max-h-[92dvh] w-full max-w-md animate-slide-up overflow-y-auto rounded-t-3xl border border-edge-strong bg-[#15181f] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-20px_80px_rgba(0,0,0,0.7)] sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Session review</p>
                <h2
                  id="finish-title"
                  className="mt-1.5 text-xl font-semibold tracking-[-0.025em] text-ink"
                >
                  Finish {session.name}?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFinishOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-faint transition hover:bg-white/[0.06] hover:text-ink"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {[
                {
                  label: "Duration",
                  value: formatTimer(elapsed),
                },
                {
                  label: "Working sets",
                  value: `${summary.workingSets}`,
                  sub: `${summary.warmupSets} warm-ups`,
                },
                {
                  label: "Tonnage",
                  value: formatTonnage(summary.tonnage),
                },
                {
                  label: "PR sets",
                  value: `${summary.prs}`,
                  sub: `${summary.completedExercises}/${exercises.length} exercises`,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                >
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                    {stat.label}
                  </p>
                  <p className="mt-1.5 font-mono text-lg font-semibold tracking-tight text-ink tabular-nums">
                    {stat.value}
                  </p>
                  {stat.sub && (
                    <p className="mt-0.5 font-mono text-[8px] uppercase tracking-wider text-faint">
                      {stat.sub}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {summary.workingSets === 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300/15 bg-amber-300/[0.05] p-2.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <p className="text-[10.5px] leading-relaxed text-amber-100/70">
                  Log at least one working set to save the session, or discard
                  it below.
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleFinish}
                disabled={finishing || discarding}
                className="btn-primary h-11 w-full text-sm"
              >
                {finishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Save & finish session
              </button>
              <button
                type="button"
                onClick={() => setFinishOpen(false)}
                className="btn-secondary h-10 w-full text-xs"
                disabled={finishing || discarding}
              >
                Keep training
              </button>
            </div>

            <div className="mt-4 border-t border-white/[0.055] pt-3">
              {!discardArmed ? (
                <button
                  type="button"
                  onClick={() => setDiscardArmed(true)}
                  className="w-full text-center font-mono text-[9px] uppercase tracking-[0.14em] text-white/25 transition hover:text-rose-300"
                >
                  Discard session
                </button>
              ) : (
                <div className="animate-fade-in rounded-xl border border-rose-400/20 bg-rose-400/[0.045] p-3">
                  <p className="text-[11px] leading-relaxed text-rose-100/80">
                    This deletes all {summary.workingSets + summary.warmupSets}{" "}
                    logged sets for this session. This cannot be undone.
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDiscardArmed(false)}
                      className="btn-secondary h-9 flex-1 text-[11px]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleDiscard}
                      disabled={discarding || finishing}
                      className="btn h-9 flex-1 bg-rose-400/15 text-[11px] text-rose-200 hover:bg-rose-400/20"
                    >
                      {discarding && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      Delete session
                    </button>
                  </div>
                </div>
              )}
            </div>

            <p className="mt-3 flex items-center justify-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-white/20">
              <Timer className="h-3 w-3" />
              Sets are already saved to your local database
            </p>
          </div>
        </div>
      )}

    </div>
  );
}

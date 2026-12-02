"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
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
import { ExercisePickerDialog } from "@/components/exercise-picker-dialog";
import { RestTimer, type RestTimerState } from "@/components/rest-timer";
import { WarmupEditor } from "@/components/warmup-editor";
import { WakeLock } from "@/components/wake-lock";
import { useSettings } from "@/components/theme-provider";
import { toast } from "@/components/toast";
import { primeAudio } from "@/lib/sound";
import { doubleProgressionGuidance } from "@/lib/double-progression";
import { getExerciseOptionsFromState } from "@/lib/apex/selectors";
import { MUSCLE_META, RPE_OPTIONS, type MuscleGroup } from "@/lib/constants";
import type {
  ActiveExerciseData,
  ActiveSessionData,
  ActiveSetLog,
  ExerciseOption,
  PreviousSet,
} from "@/lib/types";
import {
  defaultWarmupFor,
  formatWarmupStep,
  resolveWarmupWeight,
  warmupRestSeconds,
  type WarmupConfig,
  type WarmupStep,
} from "@/lib/warmup";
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
}

type SetKind = "warmup" | "working";

interface SetRow {
  key: string;
  kind: SetKind;
  index: number;
  log: ActiveSetLog | null;
  step: WarmupStep | null;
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

const inputBase =
  "h-8 min-w-0 rounded-md border border-white/[0.08] bg-[#0f1217] px-2 font-mono text-[12px] tabular-nums text-ink outline-none transition placeholder:text-white/20 focus:border-accent/50 focus:ring-2 focus:ring-accent/10 disabled:border-transparent disabled:bg-white/[0.035] disabled:text-white/70";

export function WorkoutLogger({ session }: { session: ActiveSessionData }) {
  const router = useRouter();
  const {
    state,
    logSet,
    deleteSetLog,
    finishSession,
    discardSession,
    swapSessionExercise,
    updateWorkoutWarmup,
  } = useApex();
  const { settings } = useSettings();
  const [exercises, setExercises] = useState(session.exercises);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [extraWorking, setExtraWorking] = useState<Record<string, number>>({});
  const [extraWarmups, setExtraWarmups] = useState<Record<string, number>>({});
  const [collapsedWarmups, setCollapsedWarmups] = useState<Record<string, boolean>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [rest, setRest] = useState<RestTimerState | null>(null);
  const [timerLoaded, setTimerLoaded] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundLoaded, setSoundLoaded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [discardArmed, setDiscardArmed] = useState(false);
  const [swapTarget, setSwapTarget] = useState<ActiveExerciseData | null>(null);

  const storageKey = `loadline:rest:${session.id}`;
  const exerciseOptions = useMemo(() => getExerciseOptionsFromState(state), [state]);
  const usedIds = useMemo(
    () => new Set(exercises.map((exercise) => exercise.exerciseId)),
    [exercises],
  );

  useEffect(() => {
    setExercises(session.exercises);
  }, [session.exercises]);

  /* Elapsed time -------------------------------------------------- */
  useEffect(() => {
    const started = new Date(session.startedAt).getTime();
    const update = () => setElapsed(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [session.startedAt]);

  /* Sound preference --------------------------------------------- */
  useEffect(() => {
    try {
      if (window.localStorage.getItem("loadline:sound") === "off") setSoundEnabled(false);
    } catch {
      /* ignore */
    }
    setSoundLoaded(true);
  }, []);

  useEffect(() => {
    if (!soundLoaded) return;
    try {
      window.localStorage.setItem("loadline:sound", soundEnabled ? "on" : "off");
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
      if (rest) window.localStorage.setItem(storageKey, JSON.stringify(rest));
      else window.localStorage.removeItem(storageKey);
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
    const warmupLogs = allLogs.filter((log) => log.isWarmup);
    const targetSets = exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0);
    const warmupTarget = exercises.reduce(
      (sum, exercise) => {
        const loggedMax = exercise.logs
          .filter((log) => log.isWarmup)
          .reduce(
            (max, log) => Math.max(max, log.warmupIndex ?? log.setNumber),
            0,
          );
        return (
          sum +
          Math.max(
            exercise.warmup.sets.length +
              (extraWarmups[exercise.workoutExerciseId] ?? 0),
            loggedMax,
          )
        );
      },
      0,
    );
    const completedExercises = exercises.filter((exercise) => {
      const working = exercise.logs.filter((log) => !log.isWarmup);
      return working.length >= exercise.targetSets;
    }).length;
    return {
      workingLogs,
      warmupLogs,
      workingSets: workingLogs.length,
      warmupSets: warmupLogs.length,
      targetSets,
      warmupTarget,
      tonnage: Math.round(
        workingLogs.reduce((sum, log) => sum + log.weight * log.reps, 0),
      ),
      warmupTonnage: Math.round(
        warmupLogs.reduce((sum, log) => sum + log.weight * log.reps, 0),
      ),
      prs: workingLogs.filter((log) => log.isPr).length,
      completedExercises,
      progress:
        targetSets > 0
          ? Math.min(100, Math.round((workingLogs.length / targetSets) * 100))
          : 0,
    };
  }, [exercises, extraWarmups]);

  function draftFor(row: SetRow): Draft {
    return (
      drafts[row.key] ?? {
        weight: row.suggestion.weight,
        reps: row.suggestion.reps,
        rpe: row.suggestion.rpe,
      }
    );
  }

  function updateDraft(row: SetRow, patch: Partial<Draft>) {
    setDrafts((prev) => {
      const base = prev[row.key] ?? draftFor(row);
      return { ...prev, [row.key]: { ...base, ...patch } };
    });
  }

  function workingSuggestion(exercise: ActiveExerciseData, workingIndex: number) {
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
    const rpe = lastCurrent?.rpe ?? previous?.rpe ?? exercise.rpeMin;
    return {
      weight: weight == null ? "" : String(weight),
      reps: String(reps),
      rpe,
    };
  }

  function workingWeight(exercise: ActiveExerciseData): number {
    const lastCurrent = [...exercise.logs]
      .filter((log) => !log.isWarmup)
      .sort((a, b) => a.setNumber - b.setNumber)
      .at(-1);
    if (lastCurrent) return lastCurrent.weight;
    const draftWeight = Number(drafts[`${exercise.workoutExerciseId}:s:1`]?.weight);
    if (Number.isFinite(draftWeight) && draftWeight > 0) return draftWeight;
    return exercise.previous?.sets?.[0]?.weight ?? 0;
  }

  function buildRows(exercise: ActiveExerciseData): SetRow[] {
    const config = exercise.warmup;
    const extra = extraWarmups[exercise.workoutExerciseId] ?? 0;
    const fallbackStep: WarmupStep = { loadPct: 0.6, repsMin: 5, repsMax: 5 };
    const maxLoggedWarmup = exercise.logs
      .filter((log) => log.isWarmup)
      .reduce(
        (max, log) => Math.max(max, log.warmupIndex ?? log.setNumber),
        0,
      );
    const warmupCount = Math.max(
      config.sets.length + extra,
      maxLoggedWarmup,
    );
    const steps = Array.from({ length: warmupCount }, (_, index) =>
      config.sets[index] ?? fallbackStep,
    );
    const baseWeight = workingWeight(exercise);
    const rows: SetRow[] = [];

    steps.forEach((step, index) => {
      const warmupIndex = index + 1;
      const log =
        exercise.logs.find(
          (item) =>
            item.isWarmup && (item.warmupIndex ?? item.setNumber) === warmupIndex,
        ) ?? null;
      const previousSet = exercise.previous?.warmupSets?.[index] ?? null;
      const resolved = resolveWarmupWeight(step, baseWeight, config);
      rows.push({
        key: `${exercise.workoutExerciseId}:w:${warmupIndex}`,
        kind: "warmup",
        index: warmupIndex,
        log,
        step,
        previousSet,
        suggestion: {
          weight: log ? String(log.weight) : resolved == null ? "" : String(resolved),
          reps: log ? String(log.reps) : String(step.repsMin),
          rpe: exercise.rpeMin,
        },
      });
    });

    const maxLogged = exercise.logs
      .filter((log) => !log.isWarmup)
      .reduce((max, log) => Math.max(max, log.setNumber), 0);
    const rowCount = Math.max(
      exercise.targetSets + (extraWorking[exercise.workoutExerciseId] ?? 0),
      maxLogged,
    );
    const previousSets = exercise.previous?.sets ?? [];

    for (let index = 0; index < rowCount; index++) {
      const setNumber = index + 1;
      const log =
        exercise.logs.find((item) => !item.isWarmup && item.setNumber === setNumber) ??
        null;
      rows.push({
        key: `${exercise.workoutExerciseId}:s:${setNumber}`,
        kind: "working",
        index: setNumber,
        log,
        step: null,
        previousSet:
          previousSets.length > 0
            ? previousSets[Math.min(index, previousSets.length - 1)]
            : null,
        suggestion: workingSuggestion(exercise, index),
      });
    }

    return rows;
  }

  function startRest(seconds: number, label: string) {
    const duration = Math.max(15, seconds);
    setRest({ endsAt: Date.now() + duration * 1000, duration, label });
  }

  function adjustRest(seconds: number) {
    setRest((prev) =>
      prev
        ? {
            ...prev,
            endsAt: prev.endsAt + seconds * 1000,
            duration: Math.max(15, prev.duration + seconds),
          }
        : prev,
    );
  }

  function applyLog(exercise: ActiveExerciseData, row: SetRow, log: ActiveSetLog) {
    setExercises((prev) =>
      prev.map((item) => {
        if (item.workoutExerciseId !== exercise.workoutExerciseId) return item;
        const logs = item.logs.filter((existing) => {
          if (existing.isWarmup !== log.isWarmup) return true;
          if (log.isWarmup) {
            return (
              (existing.warmupIndex ?? existing.setNumber) !==
              (log.warmupIndex ?? log.setNumber)
            );
          }
          return existing.setNumber !== log.setNumber;
        });
        return {
          ...item,
          logs: [...logs, log].sort(
            (a, b) =>
              Number(b.isWarmup) - Number(a.isWarmup) ||
              (a.warmupIndex ?? a.setNumber) - (b.warmupIndex ?? b.setNumber),
          ),
        };
      }),
    );
  }

  function saveSet(
    exercise: ActiveExerciseData,
    row: SetRow,
    options: { startTimer?: boolean; silent?: boolean } = {},
  ) {
    if (pendingKey) return null;
    const draft = drafts[row.key];
    const weightText = draft?.weight ?? row.suggestion.weight;
    const repsText = draft?.reps ?? row.suggestion.reps;
    const weight = Number(weightText);
    const reps = Math.round(Number(repsText));
    if (weightText.trim() === "" || !Number.isFinite(weight) || weight < 0) {
      if (!options.silent) toast("Enter a weight before completing the set.", "error");
      return null;
    }
    if (!Number.isFinite(reps) || reps < 1) {
      if (!options.silent) toast("Enter at least one rep.", "error");
      return null;
    }
    const isWarmup = row.kind === "warmup";
    const rpe = isWarmup ? null : (draft?.rpe ?? row.suggestion.rpe);
    primeAudio();
    setPendingKey(row.key);
    try {
      const result = logSet({
        sessionId: session.id,
        exerciseId: exercise.exerciseId,
        setNumber: row.index,
        weight,
        reps,
        rpe,
        isWarmup,
        warmupIndex: isWarmup ? row.index : null,
      });
      if (!result.ok) {
        if (!options.silent) toast(result.error ?? "Could not save the set.", "error");
        return null;
      }
      applyLog(exercise, row, result.log);
      setDrafts((prev) => ({
        ...prev,
        [row.key]: {
          weight: String(result.log.weight),
          reps: String(result.log.reps),
          rpe: result.log.rpe ?? (draft?.rpe ?? row.suggestion.rpe),
        },
      }));
      if (options.startTimer !== false && settings.autoStartRest) {
        if (isWarmup && row.step) {
          startRest(
            warmupRestSeconds(row.step, exercise.warmup.equipment),
            `${exercise.name} · W${row.index}`,
          );
        } else {
          startRest(exercise.restSeconds, exercise.name);
        }
      }
      if (result.isPr && !options.silent) {
        toast(
          `New estimated 1RM on ${exercise.name}: ${result.e1rm.toFixed(1)} kg.`,
          "success",
        );
      }
      return result;
    } catch {
      if (!options.silent) toast("Could not save the set. Try again.", "error");
      return null;
    } finally {
      setPendingKey(null);
    }
  }

  function completeSet(exercise: ActiveExerciseData, row: SetRow) {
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
              ? { ...item, logs: item.logs.filter((log) => log.id !== row.log?.id) }
              : item,
          ),
        );
        toast(
          `${row.kind === "warmup" ? `W${row.index}` : `Set ${row.index}`} removed.`,
          "info",
        );
      } catch {
        toast("Could not remove the set.", "error");
      } finally {
        setPendingKey(null);
      }
      return;
    }
    saveSet(exercise, row);
  }

  function commitWarmupEdit(exercise: ActiveExerciseData, row: SetRow) {
    if (!row.log || row.kind !== "warmup") return;
    const draft = drafts[row.key];
    if (!draft) return;
    if (draft.weight === String(row.log.weight) && draft.reps === String(row.log.reps)) return;
    saveSet(exercise, row, { startTimer: false, silent: true });
  }

  function copyPrevious(exercise: ActiveExerciseData, row: SetRow) {
    if (row.log || !row.previousSet) return;
    const previous = row.previousSet;
    setDrafts((prev) => {
      const base = prev[row.key] ?? draftFor(row);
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

  function addWarmup(exercise: ActiveExerciseData) {
    setExtraWarmups((prev) => ({
      ...prev,
      [exercise.workoutExerciseId]: (prev[exercise.workoutExerciseId] ?? 0) + 1,
    }));
    setCollapsedWarmups((prev) => ({ ...prev, [exercise.workoutExerciseId]: false }));
  }

  function addWorkingSet(exercise: ActiveExerciseData) {
    setExtraWorking((prev) => ({
      ...prev,
      [exercise.workoutExerciseId]: (prev[exercise.workoutExerciseId] ?? 0) + 1,
    }));
  }

  function updateWarmup(exercise: ActiveExerciseData, warmup: WarmupConfig) {
    setExercises((prev) =>
      prev.map((item) =>
        item.workoutExerciseId === exercise.workoutExerciseId ? { ...item, warmup } : item,
      ),
    );
    if (!session.workoutId) return;
    const result = updateWorkoutWarmup(
      session.workoutId,
      exercise.workoutExerciseId,
      warmup,
      session.id,
    );
    if (!result.ok) toast(result.error ?? "Could not save the warm-up setup.", "error");
  }

  function handleSwap(option: ExerciseOption) {
    if (!swapTarget) return;
    if (!session.workoutId) {
      toast("This session is not linked to a workout template.", "error");
      return;
    }
    const result = swapSessionExercise(
      session.id,
      swapTarget.workoutExerciseId,
      option.id,
    );
    if (!result.ok) {
      toast(result.error ?? "Could not swap the exercise.", "error");
      return;
    }
    setExercises((prev) =>
      prev.map((item) =>
        item.workoutExerciseId === swapTarget.workoutExerciseId
          ? {
              ...item,
              exerciseId: option.id,
              name: option.name,
              muscleGroup: option.muscleGroup,
              equipment: option.equipment,
              cues: option.cues,
              videoUrl: null,
              tempo: null,
              movementPattern: null,
              stretchBias: null,
              jointComfort: null,
              commonMistakes: null,
              coachNotes: null,
              logs: [],
              previous: null,
              warmup: defaultWarmupFor(option, item.order === 0),
            }
          : item,
      ),
    );
    setDrafts({});
    setSwapTarget(null);
    toast(`Swapped in ${option.name}.`, "success");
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
      <WakeLock active={settings.wakeLock} />
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0d0f12]/90 pt-[env(safe-area-inset-top)] backdrop-blur-2xl">
        <div className="mx-auto flex h-[62px] w-full max-w-4xl items-center gap-2.5 px-3 sm:px-6">
          <Link
            href="/"
            className="btn-icon h-9 w-9 shrink-0"
            aria-label="Exit workout. Your session stays active."
            title="Exit — the session stays active"
          >
            <X className="h-4 w-4" />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-50" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-faint">
                Live
              </span>
              <span className="h-2.5 w-px bg-white/10 sm:hidden" />
              <span className="font-mono text-[9.5px] tabular-nums text-muted sm:hidden">
                {formatElapsed(elapsed)}
              </span>
            </div>
            <h1 className="truncate text-[14px] font-semibold leading-tight tracking-[-0.015em] text-ink sm:text-[15px]">
              {session.name}
            </h1>
          </div>

          <div className="hidden flex-col items-end sm:flex">
            <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-faint">
              Elapsed
            </span>
            <span className="font-mono text-[12px] font-medium tabular-nums text-ink">
              {formatElapsed(elapsed)}
            </span>
          </div>

          <button
            type="button"
            onClick={openFinish}
            className="btn-primary h-9 shrink-0 px-3 text-[11px]"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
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

      <main className="mx-auto w-full max-w-4xl px-3 pb-[calc(8.5rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            {session.focus ?? "Training session"} · {formatDateLong(startedDate)} · started{" "}
            {startedTime}
          </p>
          <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-emerald-300/80">
            <CheckCircle2 className="h-3 w-3" />
            Autosaving
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x divide-white/[0.06] border-b border-white/[0.06] sm:grid-cols-4">
          <Stat label="Working sets" value={`${summary.workingSets}/${summary.targetSets}`} />
          <Stat label="Working tonnage" value={formatTonnage(summary.tonnage)} />
          <Stat label="PR sets" value={String(summary.prs)} accent="amber" />
          <Stat
            label="Warm-up · excluded"
            value={`${summary.warmupSets}/${summary.warmupTarget}`}
            sub={summary.warmupTonnage > 0 ? `${formatTonnage(summary.warmupTonnage)}` : undefined}
            accent="amber"
          />
        </div>

        <div className="mt-3 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {exercises.map((exercise, exerciseIndex) => {
            const rows = buildRows(exercise);
            const warmupRows = rows.filter((row) => row.kind === "warmup");
            const workingRows = rows.filter((row) => row.kind === "working");
            const working = exercise.logs.filter((log) => !log.isWarmup);
            const warmupLogs = exercise.logs.filter((log) => log.isWarmup);
            const volume = working.reduce((sum, log) => sum + log.weight * log.reps, 0);
            const warmupVolume = warmupLogs.reduce(
              (sum, log) => sum + log.weight * log.reps,
              0,
            );
            const bestE1rm = working.reduce(
              (max, log) => Math.max(max, epley1RM(log.weight, log.reps)),
              0,
            );
            const previous = exercise.previous;
            const beatsVolume = Boolean(
              previous && working.length > 0 && volume > previous.volume,
            );
            const beatsE1rm = Boolean(previous && bestE1rm > previous.bestE1rm + 0.01);
            const volumeDelta =
              previous && previous.volume > 0
                ? ((volume - previous.volume) / previous.volume) * 100
                : null;
            const exercisePrs = working.filter((log) => log.isPr).length;
            const progression = doubleProgressionGuidance(exercise, working);
            const muscleColor =
              MUSCLE_META[exercise.muscleGroup as MuscleGroup]?.color ?? "#64748b";
            const collapsed = collapsedWarmups[exercise.workoutExerciseId] ?? false;

            const topCurrent = working.reduce((max, log) => Math.max(max, log.weight), 0);
            const topPrevious = previous?.topWeight ?? 0;
            const weightDelta = topCurrent - topPrevious;
            const bestRepsAtTop = working
              .filter((log) => log.weight >= topCurrent)
              .reduce((max, log) => Math.max(max, log.reps), 0);
            const previousBestReps = previous?.sets
              ?.filter((set) => set.weight >= topPrevious)
              .reduce((max, set) => Math.max(max, set.reps), 0) ?? 0;
            const repDelta =
              topCurrent === topPrevious ? bestRepsAtTop - previousBestReps : 0;
            const progressionBadge =
              weightDelta > 0
                ? `+${formatWeight(weightDelta)} kg`
                : repDelta > 0
                  ? `+${repDelta} rep${repDelta === 1 ? "" : "s"}`
                  : null;

            return (
              <section key={exercise.workoutExerciseId} className="py-3">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 w-5 shrink-0 font-mono text-[10px] font-semibold tabular-nums text-white/30">
                    {String(exerciseIndex + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                        {exercise.name}
                      </h2>
                      <span
                        className="inline-flex rounded-full border px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider"
                        style={{
                          color: muscleColor,
                          borderColor: `${muscleColor}30`,
                          backgroundColor: `${muscleColor}10`,
                        }}
                      >
                        {exercise.muscleGroup}
                      </span>
                      {progressionBadge ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-emerald-300">
                          <TrendingUp className="h-2.5 w-2.5" />
                          {progressionBadge} vs last
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 font-mono text-[9.5px] tabular-nums tracking-wide text-faint">
                      {exercise.targetSets} × {exercise.repsMin}–{exercise.repsMax} @ RPE{" "}
                      {formatRpe(exercise.rpeMin)}–{formatRpe(exercise.rpeMax)} ·{" "}
                      {formatRest(exercise.restSeconds)} rest
                    </p>
                    {exercise.coachNotes ? (
                      <p className="mt-1 flex items-start gap-1.5 text-[10px] leading-relaxed text-white/40">
                        <Info className="mt-0.5 h-3 w-3 shrink-0 text-accent/50" />
                        {exercise.coachNotes}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <div className="hidden flex-col items-end gap-1 sm:flex">
                      <span className="font-mono text-[8.5px] tabular-nums text-faint">
                        <span className="text-ink">{working.length}</span> /{" "}
                        {exercise.targetSets}
                      </span>
                      <div className="flex gap-0.5">
                        {Array.from({ length: exercise.targetSets }).map((_, index) => (
                          <span
                            key={index}
                            className={cn(
                              "h-1 w-3 rounded-full transition-colors",
                              index < working.length ? "bg-accent" : "bg-white/[0.09]",
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSwapTarget(exercise)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.07] px-2 font-mono text-[8.5px] uppercase tracking-wider text-faint transition hover:border-accent/30 hover:text-accent"
                      aria-label={`Swap ${exercise.name}`}
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      <span className="hidden sm:inline">Swap</span>
                    </button>
                  </div>
                </div>

                <details className="group/cue mt-1.5 sm:ml-[30px]">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-white/30 transition hover:text-muted">
                    <ChevronDown className="h-2.5 w-2.5 transition-transform group-open/cue:rotate-180" />
                    Cue & setup
                  </summary>
                  <div className="mt-1.5 grid gap-x-4 gap-y-1 border-l border-white/[0.06] pl-2.5 text-[10px] leading-relaxed text-muted sm:grid-cols-2">
                    {exercise.cues ? (
                      <p className="sm:col-span-2">{exercise.cues}</p>
                    ) : null}
                    <p>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                        Tempo{" "}
                      </span>
                      {exercise.tempo ?? "Controlled eccentric, smooth concentric."}
                    </p>
                    <p>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                        Movement{" "}
                      </span>
                      {exercise.movementPattern ?? "—"}
                    </p>
                    <p>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                        Stretch{" "}
                      </span>
                      {exercise.stretchBias ?? "Full range."}
                    </p>
                    <p>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                        Joint{" "}
                      </span>
                      {exercise.jointComfort ?? "Stop if painful."}
                    </p>
                    {exercise.commonMistakes ? (
                      <p className="sm:col-span-2 text-amber-100/60">
                        <span className="font-mono text-[8px] uppercase tracking-wider text-amber-300/60">
                          Avoid{" "}
                        </span>
                        {exercise.commonMistakes}
                      </p>
                    ) : null}
                  </div>
                </details>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:ml-[30px]">
                  {previous ? (
                    <>
                      <span
                        className={cn(
                          "chip px-1.5 py-0.5 text-[8px]",
                          beatsVolume || beatsE1rm
                            ? "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300"
                            : "border-white/[0.07] bg-white/[0.025] text-faint",
                        )}
                      >
                        {beatsVolume || beatsE1rm ? (
                          <TrendingUp className="h-2.5 w-2.5" />
                        ) : (
                          <TrendingDown className="h-2.5 w-2.5" />
                        )}
                        {working.length > 0
                          ? beatsVolume
                            ? `Volume ${signedPercent(volumeDelta)}`
                            : beatsE1rm
                              ? "e1RM above last"
                              : `Volume ${signedPercent(volumeDelta)}`
                          : `Last ${formatTonnage(previous.volume)}`}
                      </span>
                      {exercisePrs > 0 ? (
                        <span className="chip border-amber-300/20 bg-amber-300/[0.07] px-1.5 py-0.5 text-[8px] text-amber-200">
                          <Trophy className="h-2.5 w-2.5" />
                          {exercisePrs} PR
                        </span>
                      ) : null}
                      <span className="font-mono text-[8px] uppercase tracking-wider text-white/20">
                        prev {formatNumber(previous.volume)} kg
                      </span>
                    </>
                  ) : (
                    <span className="font-mono text-[8px] uppercase tracking-wider text-white/20">
                      First time logged — baseline
                    </span>
                  )}
                </div>

                {progression ? (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[10px] leading-relaxed text-emerald-200/80 sm:ml-[30px]">
                    <Info className="mt-0.5 h-3 w-3 shrink-0 text-emerald-300/60" />
                    <span>
                      <span className="font-semibold">Double progression:</span> {progression}
                    </span>
                  </p>
                ) : null}

                <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:ml-[30px]">
                  <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-amber-300/70">
                    Warm-up
                  </span>
                  <span className="font-mono text-[9px] tabular-nums text-faint">
                    {warmupRows.length} set{warmupRows.length === 1 ? "" : "s"}
                  </span>
                  <button
                    type="button"
                    onClick={() => addWarmup(exercise)}
                    className="inline-flex h-6 items-center gap-1 rounded border border-dashed border-white/[0.1] px-1.5 font-mono text-[8px] uppercase tracking-wider text-faint transition hover:border-amber-300/30 hover:text-amber-200"
                  >
                    <Plus className="h-2.5 w-2.5" />
                    Warm-up
                  </button>
                  {warmupRows.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedWarmups((prev) => ({
                          ...prev,
                          [exercise.workoutExerciseId]: !collapsed,
                        }))
                      }
                      className="font-mono text-[8px] uppercase tracking-wider text-faint transition hover:text-ink"
                    >
                      {collapsed ? "Show" : "Hide"}
                    </button>
                  ) : null}
                  <details className="group/warmup-setup relative">
                    <summary className="cursor-pointer list-none font-mono text-[8px] uppercase tracking-wider text-faint transition hover:text-ink">
                      Setup
                    </summary>
                    <div className="mt-1.5 rounded-md border border-white/[0.06] bg-white/[0.015] p-2">
                      <WarmupEditor
                        config={exercise.warmup}
                        onChange={(warmup) => updateWarmup(exercise, warmup)}
                      />
                    </div>
                  </details>
                </div>

                <div className="mt-2">
                  <div className="hidden grid-cols-[40px_104px_minmax(0,1fr)_56px_52px_36px] gap-2 px-1 pb-1 sm:grid">
                    <span className="table-label">Set</span>
                    <span className="table-label">Previous</span>
                    <span className="table-label">KG</span>
                    <span className="table-label text-center">Reps</span>
                    <span className="table-label text-center">RPE</span>
                    <span className="table-label text-center">✓</span>
                  </div>

                  <div className="divide-y divide-white/[0.045]">
                    {collapsed
                      ? null
                      : warmupRows.map((row) => (
                          <SetTableRow
                            key={row.key}
                            row={row}
                            draft={draftFor(row)}
                            pending={pendingKey === row.key}
                            onDraft={(patch) => updateDraft(row, patch)}
                            onToggle={() => completeSet(exercise, row)}
                            onCopy={() => copyPrevious(exercise, row)}
                            onWarmupCommit={() => commitWarmupEdit(exercise, row)}
                          />
                        ))}
                    {workingRows.map((row) => (
                      <SetTableRow
                        key={row.key}
                        row={row}
                        draft={draftFor(row)}
                        pending={pendingKey === row.key}
                        onDraft={(patch) => updateDraft(row, patch)}
                        onToggle={() => completeSet(exercise, row)}
                        onCopy={() => copyPrevious(exercise, row)}
                      />
                    ))}
                  </div>

                  {collapsed && warmupRows.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedWarmups((prev) => ({
                          ...prev,
                          [exercise.workoutExerciseId]: false,
                        }))
                      }
                      className="mt-1 flex w-full items-center justify-between rounded border border-amber-300/[0.12] bg-amber-300/[0.025] px-2 py-1.5 text-left"
                    >
                      <span className="font-mono text-[8.5px] uppercase tracking-wider text-amber-200/70">
                        {warmupRows.filter((row) => row.log).length}/{warmupRows.length} warm-ups
                        done
                      </span>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                        Show
                      </span>
                    </button>
                  ) : null}

                  <div className="mt-1.5 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => addWorkingSet(exercise)}
                      className="flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-dashed border-white/[0.07] font-mono text-[8.5px] uppercase tracking-wider text-faint transition hover:border-accent/30 hover:bg-accent/[0.03] hover:text-accent"
                    >
                      <Plus className="h-3 w-3" />
                      Working set
                    </button>
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[8px] uppercase tracking-wider text-faint">
                    <span>
                      Working{" "}
                      <span className="text-muted tabular-nums">
                        {formatNumber(Math.round(volume))} kg
                      </span>
                    </span>
                    <span className="text-white/15">·</span>
                    <span className="text-amber-200/50">
                      Warm-up{" "}
                      <span className="tabular-nums">
                        {formatNumber(Math.round(warmupVolume))} kg
                      </span>{" "}
                      excluded
                    </span>
                  </p>
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col items-center gap-2 border-t border-white/[0.06] pt-3 sm:flex-row">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-400/15 bg-emerald-400/[0.06]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-ink">Everything is saved locally.</p>
              <p className="mt-0.5 font-mono text-[9px] tabular-nums text-faint">
                {summary.workingSets} working · {formatTonnage(summary.tonnage)} ·{" "}
                {formatTimer(elapsed)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openFinish}
            className="btn-primary h-9 w-full text-[11px] sm:ml-auto sm:w-auto"
          >
            Finish session
          </button>
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.14em] text-white/20">
          <LogOut className="h-3 w-3" />
          Exit any time — this session stays active until you finish
        </p>
      </main>

      <ExercisePickerDialog
        open={swapTarget !== null}
        onClose={() => setSwapTarget(null)}
        mode="swap"
        exercises={exerciseOptions}
        usedIds={usedIds}
        currentId={swapTarget?.exerciseId}
        currentExercise={
          swapTarget
            ? { name: swapTarget.name, movementPattern: swapTarget.movementPattern }
            : null
        }
        onChoose={handleSwap}
      />

      {rest && (
        <RestTimer
          rest={rest}
          soundEnabled={soundEnabled && settings.restSound}
          onToggleSound={() => setSoundEnabled((value) => !value)}
          onAdjust={adjustRest}
          onDismiss={() => setRest(null)}
          vibrationEnabled={settings.restVibration}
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
                { label: "Duration", value: formatTimer(elapsed) },
                {
                  label: "Working sets",
                  value: `${summary.workingSets}`,
                  sub: `${summary.warmupSets} warm-ups`,
                },
                { label: "Tonnage", value: formatTonnage(summary.tonnage) },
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
                  Log at least one working set to save the session, or discard it below.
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
                    This deletes all {summary.workingSets + summary.warmupSets} logged sets for
                    this session. This cannot be undone.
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
                      {discarding && <Loader2 className="h-3 w-3 animate-spin" />}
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

function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "amber";
}) {
  return (
    <div className="px-2.5 py-2">
      <p className="font-mono text-[7.5px] uppercase tracking-[0.14em] text-faint">{label}</p>
      <p
        className={cn(
          "mt-1 font-mono text-[16px] font-semibold leading-none tabular-nums tracking-[-0.03em] sm:text-[18px]",
          accent === "amber" ? "text-amber-200" : "text-ink",
        )}
      >
        {value}
      </p>
      {sub ? (
        <p className="mt-0.5 font-mono text-[7.5px] uppercase tracking-wider text-faint">{sub}</p>
      ) : null}
    </div>
  );
}

function SetTableRow({
  row,
  draft,
  pending,
  onDraft,
  onToggle,
  onCopy,
  onWarmupCommit,
}: {
  row: SetRow;
  draft: Draft;
  pending: boolean;
  onDraft: (patch: Partial<Draft>) => void;
  onToggle: () => void;
  onCopy: () => void;
  onWarmupCommit?: () => void;
}) {
  const isWarmup = row.kind === "warmup";
  const editable = !row.log || isWarmup;

  return (
    <div
      className={cn(
        "grid grid-cols-[34px_1fr_40px] items-center gap-x-2 gap-y-1.5 rounded px-1 py-1.5 transition-colors sm:grid-cols-[40px_104px_minmax(0,1fr)_56px_52px_36px] sm:gap-2",
        isWarmup && "bg-amber-400/[0.025]",
        row.log && !isWarmup && "bg-accent/[0.018]",
      )}
    >
      <div className="flex items-center gap-1">
        <span
          className={cn(
            "font-mono text-[10px] font-semibold tabular-nums",
            isWarmup ? "text-amber-300/80" : row.log ? "text-muted" : "text-faint",
          )}
        >
          {isWarmup ? `W${row.index}` : row.index}
        </span>
      </div>

      <button
        type="button"
        onClick={onCopy}
        disabled={!row.previousSet || Boolean(row.log)}
        title={row.previousSet ? "Copy last session's set" : "No previous set"}
        className="min-w-0 truncate text-left font-mono text-[9px] tabular-nums text-faint transition enabled:hover:text-muted disabled:cursor-default sm:text-[9.5px]"
      >
        {row.previousSet ? (
          <>
            {formatWeight(row.previousSet.weight)} kg × {row.previousSet.reps}
            {row.previousSet.rpe != null ? (
              <span className="ml-1 text-white/20">@{formatRpe(row.previousSet.rpe)}</span>
            ) : null}
          </>
        ) : (
          "—"
        )}
        {row.log?.isPr ? (
          <Trophy className="ml-1 inline h-2.5 w-2.5 text-amber-300" />
        ) : null}
      </button>

      <div className="col-span-3 row-start-2 flex min-w-0 items-center gap-1 sm:contents">
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          value={draft.weight}
          onChange={(event) => onDraft({ weight: event.target.value })}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => onWarmupCommit?.()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              if (isWarmup && row.log) onWarmupCommit?.();
              else onToggle();
            }
          }}
          disabled={!editable || pending}
          placeholder="kg"
          aria-label={`${isWarmup ? `Warm-up ${row.index}` : `Set ${row.index}`} weight in kilograms`}
          className={cn(inputBase, "flex-[1.5] sm:w-full")}
        />
        <span className="text-[9px] text-white/20 sm:hidden">×</span>
        <input
          type="number"
          inputMode="numeric"
          step="1"
          min="1"
          value={draft.reps}
          onChange={(event) => onDraft({ reps: event.target.value })}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => onWarmupCommit?.()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              if (isWarmup && row.log) onWarmupCommit?.();
              else onToggle();
            }
          }}
          disabled={!editable || pending}
          placeholder="reps"
          aria-label={`${isWarmup ? `Warm-up ${row.index}` : `Set ${row.index}`} reps`}
          className={cn(inputBase, "w-12 shrink-0 px-1 text-center sm:w-full")}
        />
        {isWarmup ? (
          <div className="grid h-8 w-[52px] shrink-0 place-items-center rounded-md border border-transparent bg-white/[0.02] font-mono text-[10px] text-white/20 sm:w-full">
            —
          </div>
        ) : (
          <div className="relative w-[64px] shrink-0 sm:w-full">
            <select
              value={draft.rpe}
              onChange={(event) => onDraft({ rpe: Number(event.target.value) })}
              disabled={Boolean(row.log) || pending}
              aria-label={`Set ${row.index} RPE`}
              className={cn(
                "h-8 w-full appearance-none rounded-md border border-white/[0.08] bg-[#0f1217] pl-1 pr-4 text-center font-mono text-[10px] tabular-nums text-ink outline-none transition focus:border-accent/50 disabled:border-transparent disabled:bg-white/[0.035] disabled:text-white/70",
              )}
            >
              {RPE_OPTIONS.map((option) => (
                <option key={option} value={option} className="bg-[#14171e]">
                  {formatRpe(option)}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 text-white/25" />
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onToggle}
        disabled={pending}
        aria-label={
          row.log
            ? `Remove ${isWarmup ? `warm-up ${row.index}` : `set ${row.index}`}`
            : `Complete ${isWarmup ? `warm-up ${row.index}` : `set ${row.index}`}`
        }
        title={row.log ? "Tap to undo this set" : "Complete set"}
        className={cn(
          "row-start-1 col-start-3 grid h-8 w-8 place-items-center justify-self-end rounded-md border transition-all disabled:opacity-50 sm:col-start-6 sm:justify-self-auto",
          row.log
            ? isWarmup
              ? "border-amber-300/30 bg-amber-300/20 text-amber-200"
              : "border-accent/30 bg-accent text-[#061114] shadow-[0_0_18px_-6px_rgba(34,211,238,0.65)]"
            : isWarmup
              ? "border-amber-300/[0.14] bg-amber-300/[0.03] text-amber-200/40 hover:border-amber-300/30 hover:bg-amber-300/10 hover:text-amber-200"
              : "border-white/[0.09] bg-white/[0.03] text-white/30 hover:border-accent/40 hover:bg-accent/10 hover:text-accent",
        )}
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
        )}
      </button>
    </div>
  );
}

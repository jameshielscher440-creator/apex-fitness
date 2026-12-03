"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Delete as Backspace,
  Dumbbell,
  Flame,
  History,
  Home,
  Info,
  Keyboard,
  Loader2,
  LogOut,
  Menu,
  NotebookPen,
  Plus,
  Settings,
  Sparkles,
  Timer,
  Trash2,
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
import { calculatePlates } from "@/lib/plates";
import { getExerciseOptionsFromState } from "@/lib/apex/selectors";
import { MUSCLE_META, type MuscleGroup } from "@/lib/constants";
import type {
  ActiveExerciseData,
  ActiveSessionData,
  ActiveSetLog,
  ExerciseOption,
  PreviousSet,
  SetSide,
  SetTag,
} from "@/lib/types";
import type { AppSettings } from "@/lib/settings";
import {
  autoRampSteps,
  defaultWarmupFor,
  formatWarmupStep,
  resolveWarmupWeight,
  sanitizeWarmupConfig,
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
  formatWeight,
} from "@/lib/utils";

interface Draft {
  weight: string;
  reps: string;
  rpe: number | null;
  rir: number | null;
  tags: SetTag[];
  side: SetSide;
}

type SetKind = "warmup" | "working";
type PanelType = "auto" | "info" | "note" | "plates";

interface Target {
  weight: string;
  reps: string;
  label: string;
  rpe: number | null;
  rir: number | null;
}

interface SetRow {
  key: string;
  kind: SetKind;
  index: number;
  log: ActiveSetLog | null;
  step: WarmupStep | null;
  previousSet: PreviousSet | null;
  target: Target;
}

interface ActiveCell {
  workoutExerciseId: string;
  rowKey: string;
  field: "weight" | "reps";
}

const LB_PER_KG = 2.2046226218;

const RIR_META: Array<{
  value: number | null;
  label: string;
  active: string;
  idle: string;
}> = [
  { value: 0, label: "0", active: "border-rose-500 bg-rose-500 text-on-solid", idle: "border-rose-500/30 text-rose-500" },
  { value: 1, label: "1", active: "border-orange-500 bg-orange-500 text-on-solid", idle: "border-orange-500/30 text-orange-500" },
  { value: 2, label: "2", active: "border-amber-500 bg-amber-500 text-black", idle: "border-amber-500/30 text-amber-500" },
  { value: 3, label: "3", active: "border-yellow-500 bg-yellow-500 text-black", idle: "border-yellow-500/30 text-yellow-600" },
  { value: 4, label: "4", active: "border-emerald-500 bg-emerald-500 text-on-solid", idle: "border-emerald-500/30 text-emerald-500" },
  { value: 5, label: "5", active: "border-teal-500 bg-teal-500 text-on-solid", idle: "border-teal-500/30 text-teal-500" },
  { value: 6, label: "6+", active: "border-blue-500 bg-blue-500 text-on-solid", idle: "border-blue-500/30 text-blue-500" },
  { value: null, label: "?", active: "border-edge-strong bg-raised text-ink", idle: "border-edge text-faint" },
];

const RPE_META = [10, 9, 8, 7, 6, 5] as const;

function formatRest(seconds: number) {
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function signedPercent(value: number | null) {
  if (value == null) return "—";
  const rounded = Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
}

function kgToDisplay(kg: number, unit: AppSettings["weightUnit"]) {
  const value = unit === "lb" ? kg * LB_PER_KG : kg;
  return Math.round(value * 10) / 10;
}

function displayToKg(value: number, unit: AppSettings["weightUnit"]) {
  const kg = unit === "lb" ? value / LB_PER_KG : value;
  return Math.round(kg * 100) / 100;
}

function displayWeight(kg: number, unit: AppSettings["weightUnit"]) {
  return formatWeight(kgToDisplay(kg, unit));
}

function volumeLabel(kg: number, unit: AppSettings["weightUnit"]) {
  const value = unit === "lb" ? kg * LB_PER_KG : kg;
  return `${formatNumber(Math.round(value))} ${unit}`;
}

function rirToRpe(rir: number | null) {
  if (rir == null) return null;
  return Math.max(5, 10 - rir);
}

function rpeToRir(rpe: number | null) {
  if (rpe == null) return null;
  return Math.max(0, Math.min(6, Math.round(10 - rpe)));
}

function effortTone(rir: number | null) {
  const meta = RIR_META.find((item) => item.value === rir) ?? RIR_META[RIR_META.length - 1];
  return meta;
}

function protocolCount(settings: AppSettings) {
  if (settings.warmupProtocol === "off") return 0;
  if (settings.warmupProtocol === "quick2") return 2;
  if (settings.warmupProtocol === "heavy4") return 4;
  return 3;
}

export function WorkoutLogger({ session }: { session: ActiveSessionData }) {
  const router = useRouter();
  const {
    state,
    logSet,
    deleteSetLog,
    restoreSetLog,
    finishSession,
    discardSession,
    swapSessionExercise,
    updateWorkoutWarmup,
    addSessionExercise,
    setSessionExerciseNote,
  } = useApex();
  const { settings, update } = useSettings();
  const [exercises, setExercises] = useState(session.exercises);
  const [activeExerciseId, setActiveExerciseId] = useState<string>(
    session.exercises.find(
      (exercise) =>
        exercise.logs.filter((log) => !log.isWarmup).length < exercise.targetSets,
    )?.workoutExerciseId ?? session.exercises[0]?.workoutExerciseId ?? "",
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [extraWorking, setExtraWorking] = useState<Record<string, number>>({});
  const [extraWarmups, setExtraWarmups] = useState<Record<string, number>>({});
  const [collapsedWarmups, setCollapsedWarmups] = useState<Record<string, boolean>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [rest, setRest] = useState<RestTimerState | null>(null);
  const [timerLoaded, setTimerLoaded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);
  const [discardArmed, setDiscardArmed] = useState(false);
  const [swapTarget, setSwapTarget] = useState<ActiveExerciseData | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<{ type: PanelType; id: string } | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [activeCell, setActiveCell] = useState<ActiveCell | null>(null);
  const [keypadVisible, setKeypadVisible] = useState(false);

  const storageKey = `loadline:rest:${session.id}`;
  const exerciseOptions = useMemo(() => getExerciseOptionsFromState(state), [state]);
  const usedIds = useMemo(
    () => new Set(exercises.map((exercise) => exercise.exerciseId)),
    [exercises],
  );
  const activeGym =
    settings.gymProfiles.find((gym) => gym.id === settings.activeGymProfileId) ??
    settings.gymProfiles[0] ??
    null;
  const barWeightKg = activeGym?.barWeightKg ?? settings.barWeightKg;
  const plateIncrements = activeGym?.plates?.length ? activeGym.plates : settings.plates;
  const unit = settings.weightUnit;

  useEffect(() => {
    setExercises(session.exercises);
  }, [session.exercises]);

  // Custom touch keypad defaults on for touch/mobile, hidden on desktop (pointer: fine / >=1024px);
  // always hidden if the user disables `keypad`; manual toggle still overrides.
  useEffect(() => {
    if (!settings.keypad) {
      setKeypadVisible(false);
      return;
    }
    const touch =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
    const desktop =
      window.matchMedia("(pointer: fine)").matches && window.innerWidth >= 1024;
    setKeypadVisible(desktop ? false : touch);
  }, [settings.keypad]);

  useEffect(() => {
    if (!exercises.some((exercise) => exercise.workoutExerciseId === activeExerciseId)) {
      setActiveExerciseId(exercises[0]?.workoutExerciseId ?? "");
    }
  }, [activeExerciseId, exercises]);

  /* Elapsed time and clock ---------------------------------------- */
  useEffect(() => {
    const started = new Date(session.startedAt).getTime();
    const updateClock = () => {
      setNow(Date.now());
      setElapsed(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    };
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, [session.startedAt]);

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

  /* Modal locks --------------------------------------------------- */
  useEffect(() => {
    if (!finishOpen && !menuOpen && !addOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setFinishOpen(false);
      setMenuOpen(false);
      setAddOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [finishOpen, menuOpen, addOpen]);

  function effectiveWarmup(exercise: ActiveExerciseData): WarmupConfig {
    const base = sanitizeWarmupConfig(
      exercise.warmup,
      defaultWarmupFor(exercise, exercise.order === 0, barWeightKg),
    );
    if (base.mode === "none") return base;
    if (base.mode === "auto") {
      const count = protocolCount(settings);
      return {
        ...base,
        barWeightKg: base.equipment === "barbell" ? barWeightKg : base.barWeightKg,
        sets: count > 0 ? autoRampSteps(base.equipment, count) : [],
      };
    }
    return {
      ...base,
      barWeightKg: base.equipment === "barbell" ? barWeightKg : base.barWeightKg,
    };
  }

  const summary = useMemo(() => {
    const allLogs = exercises.flatMap((exercise) => exercise.logs);
    const workingLogs = allLogs.filter((log) => !log.isWarmup);
    const warmupLogs = allLogs.filter((log) => log.isWarmup);
    const targetSets = exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0);
    const warmupTarget = exercises.reduce((sum, exercise) => {
      const loggedMax = exercise.logs
        .filter((log) => log.isWarmup)
        .reduce((max, log) => Math.max(max, log.warmupIndex ?? log.setNumber), 0);
      return (
        sum +
        Math.max(
          effectiveWarmup(exercise).sets.length +
            (extraWarmups[exercise.workoutExerciseId] ?? 0),
          loggedMax,
        )
      );
    }, 0);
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
      tonnage: workingLogs.reduce((sum, log) => sum + log.weight * log.reps, 0),
      warmupTonnage: warmupLogs.reduce((sum, log) => sum + log.weight * log.reps, 0),
      prs: workingLogs.filter((log) => log.isPr).length,
      completedExercises,
      progress:
        targetSets > 0
          ? Math.min(100, Math.round((workingLogs.length / targetSets) * 100))
          : 0,
    };
    // effectiveWarmup is intentionally derived from settings/gym profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercises, extraWarmups, settings, barWeightKg]);

  function defaultDraft(row: SetRow): Draft {
    const logged = row.log;
    return {
      weight: logged ? String(kgToDisplay(logged.weight, unit)) : row.target.weight,
      reps: logged ? String(logged.reps) : row.target.reps,
      rpe: logged ? logged.rpe : row.target.rpe,
      rir: logged ? (logged.rir ?? rpeToRir(logged.rpe)) : row.target.rir,
      tags: logged?.tags ?? [],
      side: logged?.side ?? "both",
    };
  }

  function draftFor(row: SetRow): Draft {
    return drafts[row.key] ?? defaultDraft(row);
  }

  function updateDraft(row: SetRow, patch: Partial<Draft>) {
    setDrafts((prev) => ({
      ...prev,
      [row.key]: { ...(prev[row.key] ?? defaultDraft(row)), ...patch },
    }));
  }

  function workingWeightKg(exercise: ActiveExerciseData): number {
    const lastCurrent = [...exercise.logs]
      .filter((log) => !log.isWarmup)
      .sort((a, b) => a.setNumber - b.setNumber)
      .at(-1);
    if (lastCurrent) return lastCurrent.weight;
    const draftWeight = Number(drafts[`${exercise.workoutExerciseId}:s:1`]?.weight);
    if (Number.isFinite(draftWeight) && draftWeight > 0) return displayToKg(draftWeight, unit);
    return exercise.previous?.sets?.[0]?.weight ?? 0;
  }

  function autoTarget(exercise: ActiveExerciseData, index: number): Target {
    const previousSets = exercise.previous?.sets ?? [];
    const previous = previousSets.length
      ? previousSets[Math.min(index, previousSets.length - 1)]
      : null;
    const currentBefore = [...exercise.logs]
      .filter((log) => !log.isWarmup && log.setNumber < index + 1)
      .sort((a, b) => a.setNumber - b.setNumber)
      .at(-1);

    if (!settings.autoProgression && !previous && !currentBefore) {
      return { weight: "", reps: String(exercise.repsMin), label: "First time", rpe: null, rir: null };
    }
    if (!previous && !currentBefore) {
      return { weight: "", reps: String(exercise.repsMin), label: "First time", rpe: null, rir: null };
    }
    if (!settings.autoProgression) {
      const base = currentBefore ?? previous;
      return {
        weight: base ? String(kgToDisplay(base.weight, unit)) : "",
        reps: base ? String(base.reps) : String(exercise.repsMin),
        label: "Hold",
        rpe: base?.rpe ?? null,
        rir: base?.rpe == null ? null : rpeToRir(base.rpe),
      };
    }
    if (currentBefore) {
      const nextReps = Math.min(exercise.repsMax, currentBefore.reps + 1);
      return {
        weight: String(kgToDisplay(currentBefore.weight, unit)),
        reps: String(nextReps),
        label: nextReps > currentBefore.reps ? "+1 rep" : "Repeat",
        rpe: exercise.rpeMin,
        rir: rpeToRir(exercise.rpeMin),
      };
    }

    const allTop =
      previousSets.length > 0 &&
      previousSets.every(
        (set) => set.reps >= exercise.repsMax && (set.rpe == null || set.rpe <= exercise.rpeMax + 0.5),
      );
    if (allTop) {
      const increment = unit === "lb" ? 5 : 2.5;
      return {
        weight: String(Math.round((kgToDisplay(previous?.weight ?? 0, unit) + increment) * 10) / 10),
        reps: String(exercise.repsMin),
        label: `+${increment} ${unit}`,
        rpe: exercise.rpeMin,
        rir: rpeToRir(exercise.rpeMin),
      };
    }
    return {
      weight: previous ? String(kgToDisplay(previous.weight, unit)) : "",
      reps: previous ? String(Math.min(exercise.repsMax, previous.reps + 1)) : String(exercise.repsMin),
      label: "+1 rep",
      rpe: previous?.rpe ?? exercise.rpeMin,
      rir: previous?.rpe == null ? rpeToRir(exercise.rpeMin) : rpeToRir(previous.rpe),
    };
  }

  function buildRows(exercise: ActiveExerciseData): SetRow[] {
    const config = effectiveWarmup(exercise);
    const extra = extraWarmups[exercise.workoutExerciseId] ?? 0;
    const fallbackStep: WarmupStep = { loadPct: 0.6, repsMin: 5, repsMax: 5 };
    const maxLoggedWarmup = exercise.logs
      .filter((log) => log.isWarmup)
      .reduce((max, log) => Math.max(max, log.warmupIndex ?? log.setNumber), 0);
    const warmupCount = Math.max(config.sets.length + extra, maxLoggedWarmup);
    const steps = Array.from({ length: warmupCount }, (_, index) => config.sets[index] ?? fallbackStep);
    const baseWeight = workingWeightKg(exercise);
    const rows: SetRow[] = [];

    steps.forEach((step, index) => {
      const warmupIndex = index + 1;
      const log =
        exercise.logs.find(
          (item) => item.isWarmup && (item.warmupIndex ?? item.setNumber) === warmupIndex,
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
        target: {
          weight: log
            ? String(kgToDisplay(log.weight, unit))
            : resolved == null
              ? ""
              : String(kgToDisplay(resolved, unit)),
          reps: log ? String(log.reps) : String(step.repsMin),
          label: formatWarmupStep(step, config.equipment),
          rpe: null,
          rir: null,
        },
      });
    });

    const maxLogged = exercise.logs
      .filter((log) => !log.isWarmup)
      .reduce((max, log) => Math.max(max, log.setNumber), 0);
    const rowCount = Math.max(
      0,
      exercise.targetSets + (extraWorking[exercise.workoutExerciseId] ?? 0),
      maxLogged,
    );
    const previousSets = exercise.previous?.sets ?? [];

    for (let index = 0; index < rowCount; index++) {
      const setNumber = index + 1;
      const log =
        exercise.logs.find((item) => !item.isWarmup && item.setNumber === setNumber) ?? null;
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
        target: autoTarget(exercise, index),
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
    options: { startTimer?: boolean; silent?: boolean; override?: Partial<Draft> } = {},
  ) {
    if (pendingKey) return null;
    const draft = { ...draftFor(row), ...options.override };
    const weightText = draft.weight;
    const repsText = draft.reps;
    const weightDisplay = Number(weightText);
    const reps = Math.round(Number(repsText));
    if (weightText.trim() === "" || !Number.isFinite(weightDisplay) || weightDisplay < 0) {
      if (!options.silent) toast(`Enter a weight in ${unit} before completing the set.`, "error");
      return null;
    }
    if (!Number.isFinite(reps) || reps < 1) {
      if (!options.silent) toast("Enter at least one rep.", "error");
      return null;
    }
    const isWarmup = row.kind === "warmup";
    const weight = displayToKg(weightDisplay, unit);
    const rpe = isWarmup ? null : draft.rpe;
    const rir = isWarmup ? null : draft.rir;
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
        rir,
        tags: isWarmup ? [] : draft.tags,
        side: isWarmup || draft.side === "both" ? null : draft.side,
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
          weight: String(kgToDisplay(result.log.weight, unit)),
          reps: String(result.log.reps),
          rpe: result.log.rpe ?? draft.rpe,
          rir: result.log.rir ?? draft.rir,
          tags: result.log.tags ?? draft.tags,
          side: result.log.side ?? draft.side,
        },
      }));
      if (options.startTimer !== false && settings.autoStartRest) {
        if (isWarmup && row.step) {
          startRest(
            warmupRestSeconds(row.step, effectiveWarmup(exercise).equipment),
            `${exercise.name} · W${row.index}`,
          );
        } else {
          startRest(exercise.restSeconds, exercise.name);
        }
      }
      if (result.isPr && !options.silent) {
        toast(
          `New estimated 1RM on ${exercise.name}: ${displayWeight(result.e1rm, unit)} ${unit}.`,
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
    // ✓ only marks/saves a set; deletion is a separate, explicit control.
    if (row.log) return;
    saveSet(exercise, row);
  }

  function deleteSet(exercise: ActiveExerciseData, row: SetRow) {
    if (pendingKey) return;
    // Focus recovery happens regardless of whether a log exists.
    const clearFocus = () => {
      const cur = activeCell;
      if (!cur || cur.rowKey !== row.key) return;
      // move focus to nearest remaining set in the same exercise, or close keypad
      const remaining = activeRowsRef.current.filter((r) => r.key !== row.key && r.kind === row.kind);
      const next = remaining[Math.min(row.index - 1, remaining.length - 1)] ?? remaining[remaining.length - 1];
      setActiveCell(next ? { workoutExerciseId: cur.workoutExerciseId, rowKey: next.key, field: cur.field } : null);
      if (!next) setKeypadVisible(false);
    };
    const adjustCount = (kind: SetKind) => {
      if (kind !== "working") return;
      setExtraWorking((prev) => ({ ...prev, [exercise.workoutExerciseId]: (prev[exercise.workoutExerciseId] ?? 0) - 1 }));
    };

    if (!row.log) {
      // Unlogged row: just remove it (extra working/warm-up) without touching the template.
      const weId = exercise.workoutExerciseId;
      if (row.kind === "warmup") setExtraWarmups((prev) => ({ ...prev, [weId]: Math.max(0, (prev[weId] ?? 0) - 1) }));
      else setExtraWorking((prev) => ({ ...prev, [weId]: (prev[weId] ?? 0) - 1 }));
      clearFocus();
      return;
    }

    const snapshot = { log: { ...row.log }, exerciseId: exercise.workoutExerciseId, kind: row.kind, sessionId: session.id };
    setPendingKey(row.key);
    try {
      const result = deleteSetLog(row.log.id);
      if (!result.ok) {
        toast(result.error ?? "Could not delete the set.", "error");
        return;
      }
      setExercises((prev) =>
        prev.map((item) =>
          item.workoutExerciseId === exercise.workoutExerciseId
            ? { ...item, logs: item.logs.filter((log) => log.id !== row.log?.id) }
            : item,
        ),
      );
      adjustCount(row.kind);
      clearFocus();
      toast("Set deleted · Undo", "info", {
        label: "Undo",
        onClick: () => {
          const restored = restoreSetLog({ ...snapshot.log, sessionId: snapshot.sessionId }, snapshot.sessionId);
          if (!restored.ok) {
            toast("Could not undo.", "error");
            return;
          }
          setExercises((prev) =>
            prev.map((item) => {
              if (item.workoutExerciseId !== snapshot.exerciseId) return item;
              const exists = item.logs.some((l) => l.id === snapshot.log.id);
              const logs = (exists ? item.logs : [...item.logs, { ...snapshot.log }]).sort(
                (a, b) => Number(b.isWarmup) - Number(a.isWarmup) || (a.warmupIndex ?? a.setNumber) - (b.warmupIndex ?? b.setNumber),
              );
              return { ...item, logs };
            }),
          );
          if (snapshot.kind === "working") setExtraWorking((prev) => ({ ...prev, [snapshot.exerciseId]: (prev[snapshot.exerciseId] ?? 0) + 1 }));
        },
      }, 4000);
    } catch {
      toast("Could not delete the set.", "error");
    } finally {
      setPendingKey(null);
    }
  }

  function commitWarmupEdit(exercise: ActiveExerciseData, row: SetRow) {
    if (!row.log || row.kind !== "warmup") return;
    const draft = drafts[row.key];
    if (!draft) return;
    if (draft.weight === String(kgToDisplay(row.log.weight, unit)) && draft.reps === String(row.log.reps)) {
      return;
    }
    saveSet(exercise, row, { startTimer: false, silent: true });
  }

  function copyPrevious(exercise: ActiveExerciseData, row: SetRow) {
    if (row.log || !row.previousSet) return;
    const previous = row.previousSet;
    updateDraft(row, {
      weight: String(kgToDisplay(previous.weight, unit)),
      reps: String(previous.reps),
      rpe: previous.rpe ?? exercise.rpeMin,
      rir: previous.rpe == null ? rpeToRir(exercise.rpeMin) : rpeToRir(previous.rpe),
    });
  }

  function applyTarget(exercise: ActiveExerciseData, row: SetRow) {
    if (row.log || row.kind === "warmup" || !row.target.weight) return;
    updateDraft(row, {
      weight: row.target.weight,
      reps: row.target.reps,
      rpe: row.target.rpe,
      rir: row.target.rir,
    });
  }

  function moveExercise(workoutExerciseId: string, dir: -1 | 1) {
    setExercises((prev) => {
      const i = prev.findIndex((e) => e.workoutExerciseId === workoutExerciseId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function addWarmup(exercise: ActiveExerciseData) {
    setExtraWarmups((prev) => ({
      ...prev,
      [exercise.workoutExerciseId]: (prev[exercise.workoutExerciseId] ?? 0) + 1,
    }));
    setCollapsedWarmups((prev) => ({ ...prev, [exercise.workoutExerciseId]: false }));
  }

  function copyPreviousSet(exercise: ActiveExerciseData) {
    const working = [...exercise.logs.filter((l) => !l.isWarmup)].sort((a, b) => a.setNumber - b.setNumber);
    const last = working[working.length - 1];
    const rows = buildRows(exercise).filter((r) => r.kind === "working");
    const nextIndex = rows.length + 1;
    addWorkingSet(exercise);
    if (!last) return;
    const key = `${exercise.workoutExerciseId}:s:${nextIndex}`;
    setDrafts((prev) => ({
      ...prev,
      [key]: {
        weight: String(kgToDisplay(last.weight, unit)),
        reps: String(last.reps),
        rpe: last.rpe ?? exercise.rpeMin,
        rir: last.rir ?? rpeToRir(last.rpe ?? exercise.rpeMin),
        tags: last.tags ?? [],
        side: last.side ?? "both",
      },
    }));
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

  function toggleWarmup(exercise: ActiveExerciseData) {
    const config = effectiveWarmup(exercise);
    if (config.sets.length > 0) {
      setCollapsedWarmups((prev) => ({
        ...prev,
        [exercise.workoutExerciseId]: !(prev[exercise.workoutExerciseId] ?? false),
      }));
      return;
    }
    const count = protocolCount(settings) || 3;
    updateWarmup(exercise, {
      mode: "auto",
      equipment: config.equipment,
      barWeightKg,
      sets: autoRampSteps(config.equipment, count),
    });
    setCollapsedWarmups((prev) => ({ ...prev, [exercise.workoutExerciseId]: false }));
    toast(`Generated ${count} warm-up sets from your ${settings.warmupProtocol} protocol.`, "success");
  }

  function handleSwap(option: ExerciseOption) {
    if (!swapTarget) return;
    if (!session.workoutId) {
      toast("This session is not linked to a workout template.", "error");
      return;
    }
    const result = swapSessionExercise(session.id, swapTarget.workoutExerciseId, option.id);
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
              warmup: defaultWarmupFor(option, item.order === 0, barWeightKg),
            }
          : item,
      ),
    );
    setDrafts({});
    setSwapTarget(null);
    toast(`Swapped in ${option.name}.`, "success");
  }

  function handleAddExercise(option: ExerciseOption) {
    const result = addSessionExercise(session.id, option.id);
    if (!result.ok) {
      toast(result.error ?? "Could not add the exercise.", "error");
      return;
    }
    setAddOpen(false);
    setActiveExerciseId(result.value?.workoutExerciseId ?? activeExerciseId);
    toast(`${option.name} added to this session.`, "success");
  }

  function toggleTag(exercise: ActiveExerciseData, row: SetRow, tag: SetTag) {
    const draft = draftFor(row);
    const tags = draft.tags.includes(tag)
      ? draft.tags.filter((item) => item !== tag)
      : [...draft.tags, tag];
    updateDraft(row, { tags });
    if (row.log) saveSet(exercise, row, { startTimer: false, silent: true, override: { tags } });
  }

  function cycleSide(exercise: ActiveExerciseData, row: SetRow) {
    const draft = draftFor(row);
    const side: SetSide =
      draft.side === "both" ? "left" : draft.side === "left" ? "right" : "both";
    updateDraft(row, { side });
    if (row.log) saveSet(exercise, row, { startTimer: false, silent: true, override: { side } });
  }

  function chooseEffort(value: number | null) {
    if (!activeCell) return;
    const exercise = exercises.find((item) => item.workoutExerciseId === activeCell.workoutExerciseId);
    const row = exercise ? buildRows(exercise).find((item) => item.key === activeCell.rowKey) : null;
    if (!exercise || !row) return;
    const patch: Partial<Draft> =
      settings.effortScale === "rir"
        ? { rir: value, rpe: rirToRpe(value) }
        : { rpe: value, rir: rpeToRir(value) };
    updateDraft(row, patch);
    if (row.log) {
      saveSet(exercise, row, { startTimer: false, silent: true, override: patch });
    }
  }

  function keypadPress(key: string) {
    if (!activeCell) return;
    const exercise = exercises.find((item) => item.workoutExerciseId === activeCell.workoutExerciseId);
    const row = exercise ? buildRows(exercise).find((item) => item.key === activeCell.rowKey) : null;
    if (!row) return;
    const draft = draftFor(row);
    let current = activeCell.field === "weight" ? draft.weight : draft.reps;
    if (key === "backspace") {
      current = current.slice(0, -1);
    } else if (key === "." && (activeCell.field === "reps" || current.includes("."))) {
      return;
    } else {
      current = current === "0" && key !== "." ? key : `${current}${key}`;
      current = current.slice(0, 7);
    }
    updateDraft(row, activeCell.field === "weight" ? { weight: current } : { reps: current });
  }

  function openNote(exercise: ActiveExerciseData) {
    setNoteDraft(exercise.sessionNote ?? "");
    setPanel((prev) =>
      prev?.type === "note" && prev.id === exercise.workoutExerciseId
        ? null
        : { type: "note", id: exercise.workoutExerciseId },
    );
  }

  function saveNote(exercise: ActiveExerciseData) {
    const result = setSessionExerciseNote(
      session.id,
      exercise.workoutExerciseId,
      noteDraft,
    );
    if (!result.ok) {
      toast(result.error ?? "Could not save the note.", "error");
      return;
    }
    setExercises((prev) =>
      prev.map((item) =>
        item.workoutExerciseId === exercise.workoutExerciseId
          ? { ...item, sessionNote: noteDraft.trim() || null }
          : item,
      ),
    );
    setPanel(null);
    toast("Exercise note saved.", "success");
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
      // stop rest timer + release persisted rest
      setRest(null);
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
      setDiscardOpen(false);
      setFinishOpen(false);
      toast("Workout discarded", "info");
      router.push("/");
    } catch {
      toast("Could not discard the session.", "error");
      setDiscarding(false);
    }
  }

  const activeExercise =
    exercises.find((exercise) => exercise.workoutExerciseId === activeExerciseId) ??
    exercises[0] ??
    null;
  const activeRows = activeExercise ? buildRows(activeExercise) : [];
  const activeRowsRef = useRef<SetRow[]>([]);
  activeRowsRef.current = activeRows;
  const activeWarmupRows = activeRows.filter((row) => row.kind === "warmup");
  const activeWorkingRows = activeRows.filter((row) => row.kind === "working");
  const activeWorking = activeExercise
    ? activeExercise.logs.filter((log) => !log.isWarmup)
    : [];
  const activeWarmupLogs = activeExercise
    ? activeExercise.logs.filter((log) => log.isWarmup)
    : [];
  const activeVolume = activeWorking.reduce((sum, log) => sum + log.weight * log.reps, 0);
  const activeWarmupVolume = activeWarmupLogs.reduce(
    (sum, log) => sum + log.weight * log.reps,
    0,
  );
  const activePrevious = activeExercise?.previous ?? null;
  const activeBestE1rm = activeWorking.reduce(
    (max, log) => Math.max(max, epley1RM(log.weight, log.reps)),
    0,
  );
  const progression =
    activeExercise && settings.autoProgression
      ? doubleProgressionGuidance(activeExercise, activeWorking)
      : null;
  const muscleColor = activeExercise
    ? MUSCLE_META[activeExercise.muscleGroup as MuscleGroup]?.color ?? "#64748B"
    : "#64748B";
  const activePanel = activeExercise && panel?.id === activeExercise.workoutExerciseId ? panel.type : null;
  const collapsed = activeExercise
    ? collapsedWarmups[activeExercise.workoutExerciseId] ?? false
    : false;
  const restRemaining = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  const restActive = Boolean(rest && restRemaining > 0);

  const activeCellRow =
    activeCell && activeExercise
      ? buildRows(activeExercise).find((row) => row.key === activeCell.rowKey) ?? null
      : null;
  const activeCellDraft = activeCellRow ? draftFor(activeCellRow) : null;
  const activeCellValue =
    activeCell && activeCellDraft
      ? activeCell.field === "weight"
        ? activeCellDraft.weight
        : activeCellDraft.reps
      : "";

  const plateTarget = (() => {
    if (!activeExercise) return 0;
    const firstWorking = activeRows.find(
      (row) => row.kind === "working" && row.target.weight !== "",
    );
    const draftValue = firstWorking ? draftFor(firstWorking).weight : "";
    return Number(draftValue || 0);
  })();
  const displayBar = unit === "kg" ? barWeightKg : kgToDisplay(barWeightKg, unit);
  const displayPlates = plateIncrements.map((plate) =>
    unit === "kg" ? plate : Math.round(plate * LB_PER_KG * 10) / 10,
  );
  const plateResult = calculatePlates(plateTarget, displayBar, displayPlates);

  const startedDate = new Date(session.startedAt);
  const startedTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(startedDate);

  return (
    <div className="min-h-dvh bg-canvas">
      <WakeLock active={settings.wakeLock} />

      {/* Top session bar ------------------------------------------------ */}
      <header className="sticky top-0 z-40 border-b border-edge bg-canvas/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-[58px] w-full max-w-3xl items-center gap-2 px-3 sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="live-control grid h-9 w-9 shrink-0 place-items-center"
            aria-label="Open workout menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ink opacity-30" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-ink" />
              </span>
              <span className="font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-muted">
                Live
              </span>
              <span className="h-3 w-px bg-edge" />
              <span className="truncate text-[12px] font-medium text-muted">{session.name}</span>
            </div>
            <p className="mt-0.5 font-mono text-[17px] font-semibold leading-none tracking-[-0.03em] text-ink tabular-nums">
              {formatElapsed(elapsed)}
            </p>
          </div>

          <div
            className={cn(
              "hidden h-9 items-center gap-1.5 rounded-full border px-2.5 sm:flex",
              restActive
                ? "border-ink/30 bg-raised text-ink"
                : "border-edge bg-panel-2 text-muted",
            )}
            role="timer"
            aria-label="Rest countdown"
          >
            <Timer className="h-3.5 w-3.5" />
            <span className="font-mono text-[12px] font-semibold tabular-nums">
              {formatTimer(restRemaining)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setDiscardOpen(true)}
            className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-edge px-2.5 text-[11px] font-semibold text-muted transition hover:border-danger hover:text-danger"
            aria-label="Cancel workout"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>

          <button
            type="button"
            onClick={openFinish}
            className="live-btn-primary h-9 shrink-0 px-3.5"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
            Finish
          </button>
        </div>

        <div className="mx-auto flex h-8 w-full max-w-3xl items-center justify-between border-t border-edge/70 px-3 sm:hidden">
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            {summary.workingSets}/{summary.targetSets} sets · {summary.progress}%
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 font-mono text-[10px] tabular-nums",
              restActive ? "text-ink" : "text-faint",
            )}
          >
            <Timer className="h-3 w-3" />
            {formatTimer(restRemaining)}
          </span>
        </div>
        <div className="h-[2px] w-full bg-edge/60">
          <div
            className="h-full bg-ink transition-[width] duration-500"
            style={{ width: `${summary.progress}%` }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-3 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-28 sm:pt-4 lg:max-w-6xl">
        {/* Horizontal exercise strip ------------------------------------ */}
        <div className="-mx-3 overflow-x-auto px-3 pb-1 scrollbar-none sm:-mx-6 sm:px-6">
          <div className="flex min-w-max items-stretch gap-2">
            {exercises.map((exercise, index) => {
              const working = exercise.logs.filter((log) => !log.isWarmup);
              const complete = working.length >= exercise.targetSets;
              const active = exercise.workoutExerciseId === activeExercise?.workoutExerciseId;
              return (
                <button
                  key={exercise.workoutExerciseId}
                  type="button"
                  onClick={() => setActiveExerciseId(exercise.workoutExerciseId)}
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "relative flex h-[66px] w-[58px] shrink-0 flex-col items-center justify-center rounded-xl border bg-panel-2 transition-colors",
                    active ? "border-ink/50 text-ink" : "border-edge text-muted hover:border-edge-strong",
                  )}
                >
                  <span className="font-mono text-[10px] font-semibold tabular-nums text-faint">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Dumbbell className={cn("mt-0.5 h-4 w-4", complete && "text-emerald-500")} />
                  <span className="mt-0.5 max-w-[50px] truncate text-[8px] font-medium">
                    {exercise.muscleGroup}
                  </span>
                  {complete ? (
                    <span className="absolute right-1 top-1 grid h-3 w-3 place-items-center rounded-full bg-emerald-500 text-on-solid">
                      <Check className="h-2 w-2" strokeWidth={3} />
                    </span>
                  ) : null}
                  {active ? <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-ink" /> : null}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="grid h-[66px] w-[52px] shrink-0 place-items-center rounded-xl border border-dashed border-edge-strong text-muted transition-colors hover:border-ink/40 hover:text-ink"
              aria-label="Add exercise to this session"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Session summary --------------------------------------------- */}
        <div className="mt-3 grid grid-cols-3 divide-x divide-edge rounded-xl border border-edge bg-panel text-center">
          <Stat label="Hard sets" value={`${summary.workingSets}/${summary.targetSets}`} />
          <Stat label="Tonnage" value={volumeLabel(summary.tonnage, unit)} />
          <Stat label="PR sets" value={String(summary.prs)} />
        </div>

        {reorderMode ? (
        <div className="mx-auto mt-2 w-full max-w-3xl rounded-xl border border-edge bg-panel-2 p-2">
          {exercises.map((exercise, index) => (
            <div key={exercise.workoutExerciseId} className="flex items-center justify-between gap-2 px-2 py-1.5 text-[12px] text-ink">
              <span className="min-w-0 flex-1 truncate">{index + 1}. {exercise.name}</span>
              <button type="button" onClick={() => moveExercise(exercise.workoutExerciseId, -1)} disabled={index === 0} className="btn-icon h-7 w-7 disabled:opacity-30" aria-label="Move up">▲</button>
              <button type="button" onClick={() => moveExercise(exercise.workoutExerciseId, 1)} disabled={index === exercises.length - 1} className="btn-icon h-7 w-7 disabled:opacity-30" aria-label="Move down">▼</button>
            </div>
          ))}
        </div>
      ) : null}

      {activeExercise ? (
        <div className="lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-5">
          <section className="mt-4">
            {/* Exercise header ------------------------------------------ */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[24px] font-semibold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[30px]">
                    {activeExercise.name}
                  </h1>
                  <span
                    className="rounded-full border px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-wider"
                    style={{
                      color: muscleColor,
                      borderColor: `${muscleColor}45`,
                      backgroundColor: `${muscleColor}12`,
                    }}
                  >
                    {activeExercise.muscleGroup}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10.5px] tabular-nums tracking-wide text-muted">
                  Set {Math.min(activeWorking.length + 1, activeWorkingRows.length)} of{" "}
                  {activeWorkingRows.length} · {activeExercise.repsMin}–{activeExercise.repsMax} reps ·{" "}
                  {formatRest(activeExercise.restSeconds)} rest
                </p>
              </div>
              <div className="hidden shrink-0 text-right sm:block">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">Exercise</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-ink">
                  {String(exercises.indexOf(activeExercise) + 1).padStart(2, "0")}/
                  {String(exercises.length).padStart(2, "0")}
                </p>
              </div>
            </div>

            {/* Action pills --------------------------------------------- */}
            <div className="-mx-3 mt-3 flex gap-1.5 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:px-0">
              <button
                type="button"
                onClick={() =>
                  setPanel((prev) =>
                    prev?.type === "auto" && prev.id === activeExercise.workoutExerciseId
                      ? null
                      : { type: "auto", id: activeExercise.workoutExerciseId },
                  )
                }
                className={cn(
                  "live-pill gap-1",
                  activePanel === "auto" && "live-pill-active",
                  !settings.autoProgression && "opacity-70",
                )}
                aria-pressed={activePanel === "auto"}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Auto
              </button>
              <button
                type="button"
                onClick={() =>
                  setPanel((prev) =>
                    prev?.type === "info" && prev.id === activeExercise.workoutExerciseId
                      ? null
                      : { type: "info", id: activeExercise.workoutExerciseId },
                  )
                }
                className={cn("live-pill", activePanel === "info" && "live-pill-active")}
                aria-pressed={activePanel === "info"}
              >
                <Info className="h-3.5 w-3.5" />
                Info
              </button>
              <button
                type="button"
                onClick={() => toggleWarmup(activeExercise)}
                className={cn(
                  "live-pill",
                  activeWarmupRows.length > 0 && !collapsed && "live-pill-active",
                )}
                aria-pressed={activeWarmupRows.length > 0 && !collapsed}
              >
                <Flame className="h-3.5 w-3.5" />
                Warm Up
              </button>
              <button
                type="button"
                onClick={() => setSwapTarget(activeExercise)}
                className="live-pill"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Swap
              </button>
              <button
                type="button"
                onClick={() => openNote(activeExercise)}
                className={cn(
                  "live-pill",
                  activePanel === "note" && "live-pill-active",
                  activeExercise.sessionNote && activePanel !== "note" && "border-ink/40 text-ink",
                )}
                aria-pressed={activePanel === "note"}
              >
                <NotebookPen className="h-3.5 w-3.5" />
                Note
              </button>
              <button
                type="button"
                onClick={() =>
                  setPanel((prev) =>
                    prev?.type === "plates" && prev.id === activeExercise.workoutExerciseId
                      ? null
                      : { type: "plates", id: activeExercise.workoutExerciseId },
                  )
                }
                className={cn("live-pill", activePanel === "plates" && "live-pill-active")}
                aria-pressed={activePanel === "plates"}
              >
                <Calculator className="h-3.5 w-3.5" />
                Plates
              </button>
            </div>

            {/* Inline panels -------------------------------------------- */}
            {activePanel === "auto" ? (
              <div className="mt-2 rounded-xl border border-edge bg-panel-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-ink">
                    Auto-progression {settings.autoProgression ? "on" : "off"}
                  </p>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.autoProgression}
                    onClick={() => update({ autoProgression: !settings.autoProgression })}
                    className={cn(
                      "relative h-5 w-9 rounded-full border transition-colors",
                      settings.autoProgression ? "border-ink/50 bg-ink" : "border-edge bg-raised",
                    )}
                  >
                    <span
                      className={cn(
                        "absolute top-0.5 h-4 w-4 rounded-full bg-canvas transition-all",
                        settings.autoProgression ? "left-[18px]" : "left-0.5 bg-muted",
                      )}
                    />
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                  {settings.autoProgression
                    ? `Targets read last session plus your effort (${settings.effortScale.toUpperCase()}). When every set hits the top of the rep range, the next target adds ${unit === "kg" ? "2.5 kg" : "5 lb"}; otherwise it adds one rep.`
                    : "Targets mirror the previous session. Turn this on to apply double progression automatically."}
                </p>
                {progression ? (
                  <p className="mt-2 rounded-lg border border-edge bg-panel px-2.5 py-2 text-[11px] leading-relaxed text-muted">
                    {progression}
                  </p>
                ) : null}
              </div>
            ) : null}

            {activePanel === "info" ? (
              <div className="mt-2 rounded-xl border border-edge bg-panel-2 p-3 text-[11px] leading-relaxed text-muted">
                <p className="font-medium text-ink">{activeExercise.cues || "No form cues saved for this exercise."}</p>
                <div className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                  <p><span className="font-mono text-[9px] uppercase tracking-wider text-faint">Tempo </span>{activeExercise.tempo ?? "Controlled eccentric, smooth concentric."}</p>
                  <p><span className="font-mono text-[9px] uppercase tracking-wider text-faint">Movement </span>{activeExercise.movementPattern ?? "—"}</p>
                  <p><span className="font-mono text-[9px] uppercase tracking-wider text-faint">Stretch </span>{activeExercise.stretchBias ?? "Full range."}</p>
                  <p><span className="font-mono text-[9px] uppercase tracking-wider text-faint">Joint </span>{activeExercise.jointComfort ?? "Stop if painful."}</p>
                  <p><span className="font-mono text-[9px] uppercase tracking-wider text-faint">Equipment </span>{activeExercise.equipment}</p>
                  <p><span className="font-mono text-[9px] uppercase tracking-wider text-faint">Coach </span>{activeExercise.coachNotes ?? "—"}</p>
                </div>
                {activeExercise.commonMistakes ? (
                  <p className="mt-2 border-t border-edge pt-2 text-amber-600 dark:text-amber-300">
                    <span className="font-mono text-[9px] uppercase tracking-wider">Avoid </span>
                    {activeExercise.commonMistakes}
                  </p>
                ) : null}
              </div>
            ) : null}

            {activePanel === "note" ? (
              <div className="mt-2 rounded-xl border border-edge bg-panel-2 p-3">
                <label htmlFor="exercise-note" className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                  Note for {activeExercise.name}
                </label>
                <textarea
                  id="exercise-note"
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  rows={3}
                  placeholder="Setup, cues, pain, tempo, anything you want next time…"
                  className="mt-1.5 w-full resize-none rounded-lg border border-edge bg-panel px-2.5 py-2 text-[13px] leading-relaxed text-ink outline-none transition-colors focus:border-ink focus:ring-2 focus:ring-ink/20"
                />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => saveNote(activeExercise)} className="live-btn-primary h-8 px-3 text-[11px]">
                    Save note
                  </button>
                  <button type="button" onClick={() => setPanel(null)} className="live-pill">
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            {activePanel === "plates" ? (
              <div className="mt-2 rounded-xl border border-edge bg-panel-2 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[12px] font-semibold text-ink">Plate calculator</p>
                    <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-wider text-faint">
                      {activeGym?.name ?? "Gym profile"} · {displayWeight(barWeightKg, unit)} {unit} bar · per side
                    </p>
                  </div>
                  <span className="font-mono text-[18px] font-semibold tabular-nums text-ink">
                    {formatWeight(plateTarget)} {unit}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {plateResult.perSide.length === 0 ? (
                    <span className="text-[11px] text-muted">No plates needed.</span>
                  ) : (
                    plateResult.perSide.map((plate) => (
                      <span key={plate.weight} className="rounded-full border border-ink/20 bg-panel px-2.5 py-1 font-mono text-[11px] tabular-nums text-ink">
                        {plate.count} × {plate.weight}
                      </span>
                    ))
                  )}
                </div>
                <p className="mt-2 font-mono text-[10px] tabular-nums text-muted">
                  Loaded {formatWeight(plateResult.total)} {unit}
                  {plateResult.remainder > 0
                    ? ` · ${plateResult.remainder} ${unit} remaining`
                    : " · exact"}
                </p>
              </div>
            ) : null}

            {/* Previous / progression badges ----------------------------- */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {activePrevious ? (
                <>
                  <span className={cn(
                    "live-pill h-7 px-2 text-[9.5px]",
                    activeVolume > activePrevious.volume || activeBestE1rm > activePrevious.bestE1rm
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                      : "text-muted",
                  )}>
                    {activeVolume > activePrevious.volume || activeBestE1rm > activePrevious.bestE1rm ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    Last {volumeLabel(activePrevious.volume, unit)}
                  </span>
                  {activeWorking.some((log) => log.isPr) ? (
                    <span className="live-pill h-7 border-amber-500/30 bg-amber-500/10 px-2 text-[9.5px] text-amber-600 dark:text-amber-300">
                      <Trophy className="h-3 w-3" />
                      {activeWorking.filter((log) => log.isPr).length} PR
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="live-pill h-7 px-2 text-[9.5px] text-faint">First time — baseline</span>
              )}
              {progression ? (
                <span className="hidden items-center gap-1 font-mono text-[9px] text-muted sm:inline-flex">
                  <Info className="h-3 w-3" />
                  Double progression active
                </span>
              ) : null}
            </div>

            {/* Set table ------------------------------------------------- */}
            <div className="mt-3">
              <div className="grid grid-cols-[30px_minmax(52px,1fr)_64px_42px_34px] items-center gap-1.5 px-1 pb-1.5">
                <span className="table-label">Set</span>
                <span className="table-label">Auto</span>
                <span className="table-label text-center">{unit === "kg" ? "Kg" : "Lb"}</span>
                <span className="table-label text-center">Reps</span>
                <span className="table-label text-center">✓</span>
              </div>

              <div className="divide-y divide-edge rounded-xl border border-edge bg-panel">
                {activeWarmupRows.length > 0 && !collapsed
                  ? activeWarmupRows.map((row) => (
                      <SetTableRow
                        key={row.key}
                        row={row}
                        draft={draftFor(row)}
                        unit={unit}
                        effortScale={settings.effortScale}
                        customKeypad={settings.keypad && keypadVisible}
                        activeField={
                          activeCell?.rowKey === row.key ? activeCell.field : null
                        }
                        pending={pendingKey === row.key}
                        onDraft={(patch) => updateDraft(row, patch)}
                        onEdit={(field) => {
                          setActiveCell({
                            workoutExerciseId: activeExercise.workoutExerciseId,
                            rowKey: row.key,
                            field,
                          });
                        }}
                        onToggle={() => completeSet(activeExercise, row)}
                        onCopy={() => copyPrevious(activeExercise, row)}
                        onApplyTarget={() => applyTarget(activeExercise, row)}
                        onWarmupCommit={() => commitWarmupEdit(activeExercise, row)}
                        onTag={(tag) => toggleTag(activeExercise, row, tag)}
                        onSide={() => cycleSide(activeExercise, row)}
                        onDelete={() => deleteSet(activeExercise, row)}
                      />
                    ))
                  : null}

                {collapsed && activeWarmupRows.length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedWarmups((prev) => ({
                        ...prev,
                        [activeExercise.workoutExerciseId]: false,
                      }))
                    }
                    className="flex w-full items-center justify-between px-3 py-2 text-left"
                  >
                    <span className="font-mono text-[9px] uppercase tracking-wider text-amber-600 dark:text-amber-300">
                      {activeWarmupRows.filter((row) => row.log).length}/{activeWarmupRows.length} warm-ups done
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-faint">Show</span>
                  </button>
                ) : null}

                {activeWorkingRows.length === 0 ? (
                  <div className="px-3 py-6 text-center text-[11px] font-medium uppercase tracking-wider text-faint">
                    No sets · + Add Set
                  </div>
                ) : null}
                {activeWorkingRows.map((row) => (
                  <SetTableRow
                    key={row.key}
                    row={row}
                    draft={draftFor(row)}
                    unit={unit}
                    effortScale={settings.effortScale}
                    customKeypad={settings.keypad && keypadVisible}
                    activeField={activeCell?.rowKey === row.key ? activeCell.field : null}
                    pending={pendingKey === row.key}
                    onDraft={(patch) => updateDraft(row, patch)}
                    onEdit={(field) => {
                      setActiveCell({
                        workoutExerciseId: activeExercise.workoutExerciseId,
                        rowKey: row.key,
                        field,
                      });
                    }}
                    onToggle={() => completeSet(activeExercise, row)}
                    onCopy={() => copyPrevious(activeExercise, row)}
                    onApplyTarget={() => applyTarget(activeExercise, row)}
                    onTag={(tag) => toggleTag(activeExercise, row, tag)}
                    onSide={() => cycleSide(activeExercise, row)}
                        onDelete={() => deleteSet(activeExercise, row)}
                  />
                ))}
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => copyPreviousSet(activeExercise)}
                  className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-dashed border-edge-strong font-mono text-[9px] uppercase tracking-wider text-muted transition-colors hover:border-ink/40 hover:text-ink"
                  aria-label="Copy previous set"
                >
                  <Plus className="h-3 w-3" />
                  Copy Previous Set
                </button>
                <button
                  type="button"
                  onClick={() => addWorkingSet(activeExercise)}
                  aria-label="Add working set"
                  className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-dashed border-edge-strong font-mono text-[9px] uppercase tracking-wider text-muted transition-colors hover:border-ink/40 hover:text-ink"
                >
                  <Plus className="h-3 w-3" />
                  Add Set
                </button>
                <button
                  type="button"
                  onClick={() => addWarmup(activeExercise)}
                  className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-dashed border-edge-strong font-mono text-[9px] uppercase tracking-wider text-muted transition-colors hover:border-ink/40 hover:text-ink"
                >
                  <Plus className="h-3 w-3" />
                  Warm-up
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[9px] uppercase tracking-wider text-faint">
                <span>
                  Working <span className="tabular-nums text-muted">{volumeLabel(activeVolume, unit)}</span>
                </span>
                <span className="text-amber-600/80 dark:text-amber-300/70">
                  Warm-up <span className="tabular-nums">{volumeLabel(activeWarmupVolume, unit)}</span> excluded
                </span>
              </div>

              <details className="group/warmup-setup mt-2">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-faint transition-colors hover:text-ink">
                  <ChevronDown className="h-3 w-3 transition-transform group-open/warmup-setup:rotate-180" />
                  Warm-up setup
                </summary>
                <div className="mt-1.5 rounded-xl border border-edge bg-panel-2 p-2.5">
                  <WarmupEditor
                    config={effectiveWarmup(activeExercise)}
                    onChange={(warmup) => updateWarmup(activeExercise, warmup)}
                  />
                </div>
              </details>
            </div>
          </section>
          {/* Desktop live side panel: Exercise Info, Cues, Previous History, Plate Calculator */}
          <aside className="mt-4 hidden space-y-3 rounded-2xl border border-edge bg-panel p-4 lg:block">
            <div>
              <p className="eyebrow">Exercise info</p>
              <h2 className="mt-1 text-[15px] font-semibold text-ink">{activeExercise.name}</h2>
              <p className="mt-1 text-[11px] text-muted">{activeExercise.muscleGroup}{activeExercise.equipment ? ` · ${activeExercise.equipment}` : ""}</p>
            </div>
            <div>
              <p className="eyebrow">Cues</p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">{activeExercise.cues || "No execution notes yet."}</p>
            </div>
            <div>
              <p className="eyebrow">Previous history</p>
              {activeExercise.previous?.sets?.length ? (
                <ul className="mt-1 space-y-1 font-mono text-[11px] tabular-nums text-ink">
                  {activeExercise.previous.sets.slice(0, 5).map((s, i) => (
                    <li key={i}>Set {s.setNumber} · {displayWeight(s.weight, unit)} × {s.reps}{s.rpe != null ? ` @ ${rpeToRir(s.rpe)} RIR` : ""}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[11px] text-faint">No previous session.</p>
              )}
            </div>
            <div>
              <p className="eyebrow">Plate calculator</p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-muted">
                {plateTarget ? `${displayWeight(plateTarget, unit)} ${unit}` : "Enter a weight"}
              </p>
            </div>
          </aside>
        </div>
        ) : (
          <div className="mt-6 rounded-xl border border-edge bg-panel p-6 text-center">
            <p className="text-sm font-medium text-ink">This session has no exercises.</p>
            <button type="button" onClick={() => setAddOpen(true)} className="live-btn-primary mt-3 h-9 px-4">
              <Plus className="h-4 w-4" /> Add exercise
            </button>
          </div>
        )}

        <div className="mt-5 flex flex-col items-center gap-2 border-t border-edge pt-3 sm:flex-row">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg border border-edge bg-panel-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-ink">Everything is saved locally.</p>
              <p className="mt-0.5 font-mono text-[9px] tabular-nums text-faint">
                {summary.workingSets} working · {volumeLabel(summary.tonnage, unit)} · {formatElapsed(elapsed)}
              </p>
            </div>
          </div>
          <button type="button" onClick={openFinish} className="live-btn-primary h-9 w-full px-4 sm:ml-auto sm:w-auto">
            Finish session
          </button>
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
          <LogOut className="h-3 w-3" />
          Exit any time — this session stays active until you finish
        </p>
      </main>

      {/* RIR strip + custom keypad -------------------------------------- */}
      {activeCell && activeCellDraft ? (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-edge bg-canvas/98 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
          <div className="mx-auto w-full max-w-3xl px-3 pb-2 pt-2 sm:px-6">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                {activeCell.field === "weight" ? `Weight · ${unit}` : "Reps"} · set{" "}
                {activeCellRow?.kind === "warmup" ? `W${activeCellRow.index}` : activeCellRow?.index}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[20px] font-semibold leading-none tabular-nums text-ink">
                  {activeCellValue || "0"}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveCell(null)}
                  className="grid h-6 w-6 place-items-center rounded-md text-faint hover:bg-panel-2 hover:text-ink"
                  aria-label="Close keypad"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {activeCellRow?.kind === "working" ? (
              <div className="mb-1.5 flex gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                {settings.effortScale === "rir"
                  ? RIR_META.map((item) => {
                      const selected = activeCellDraft.rir === item.value;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => chooseEffort(item.value)}
                          aria-pressed={selected}
                          className={cn(
                            "grid h-8 min-w-8 shrink-0 place-items-center rounded-full border px-2 font-mono text-[11px] font-semibold tabular-nums transition-colors",
                            selected ? item.active : cn("bg-panel-2 hover:bg-raised", item.idle),
                          )}
                        >
                          {item.label}
                        </button>
                      );
                    })
                  : [...RPE_META, null].map((value) => {
                      const selected = value == null ? activeCellDraft.rpe == null : activeCellDraft.rpe === value;
                      const rir = value == null ? null : rpeToRir(value);
                      const meta = effortTone(rir);
                      return (
                        <button
                          key={String(value)}
                          type="button"
                          onClick={() => chooseEffort(value)}
                          aria-pressed={selected}
                          className={cn(
                            "grid h-8 min-w-8 shrink-0 place-items-center rounded-full border px-2 font-mono text-[11px] font-semibold tabular-nums transition-colors",
                            selected ? meta.active : cn("bg-panel-2 hover:bg-raised", meta.idle),
                          )}
                        >
                          {value == null ? "?" : formatRpe(value)}
                        </button>
                      );
                    })}
              </div>
            ) : null}

            {settings.keypad && keypadVisible ? (
              <div className="flex items-stretch gap-1.5">
                <div className="grid flex-1 grid-cols-3 gap-1.5">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", ".", "backspace"].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => keypadPress(key)}
                      className={cn("live-key", key === "backspace" && "text-muted")}
                      aria-label={key === "backspace" ? "Backspace" : `Key ${key}`}
                    >
                      {key === "backspace" ? <Backspace className="h-4 w-4" /> : key}
                    </button>
                  ))}
                </div>
                <div className="grid w-[64px] shrink-0 grid-rows-[1fr_1fr_1fr_1.35fr] gap-1.5">
                  <button
                    type="button"
                    onClick={() => setKeypadVisible(false)}
                    className="live-key-action grid place-items-center"
                    aria-label="Use system keyboard"
                    title="Use system keyboard"
                  >
                    <Keyboard className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => chooseEffort(settings.effortScale === "rir" ? activeCellDraft.rir : activeCellDraft.rpe)}
                    className="live-key-action text-[10px]"
                    title="Effort"
                  >
                    {settings.effortScale === "rir" ? "RIR" : "RPE"}
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const exercise = exercises.find((item) => item.workoutExerciseId === activeCell.workoutExerciseId);
                        if (!exercise || !activeCellRow) return;
                        toggleTag(exercise, activeCellRow, "F");
                      }}
                      className={cn("live-key-action text-[11px]", activeCellDraft.tags.includes("F") && "border-ink bg-ink text-canvas")}
                      aria-label="Failure"
                    >
                      F
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const exercise = exercises.find((item) => item.workoutExerciseId === activeCell.workoutExerciseId);
                        if (!exercise || !activeCellRow) return;
                        toggleTag(exercise, activeCellRow, "P");
                      }}
                      className={cn("live-key-action text-[11px]", activeCellDraft.tags.includes("P") && "border-ink bg-ink text-canvas")}
                      aria-label="Partials"
                    >
                      P
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeCellRow) return;
                      const exercise = exercises.find((item) => item.workoutExerciseId === activeCell.workoutExerciseId);
                      if (!exercise) return;
                      completeSet(exercise, activeCellRow);
                      setActiveCell(null);
                    }}
                    className="grid h-full w-full place-items-center rounded-xl bg-ink text-canvas transition-opacity active:opacity-80"
                    aria-label="Confirm set"
                  >
                    <Check className="h-5 w-5" strokeWidth={3} />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {activeCell && !keypadVisible && settings.keypad ? (
        <button
          type="button"
          onClick={() => setKeypadVisible(true)}
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-3 z-40 grid h-10 w-10 place-items-center rounded-full border border-edge bg-panel text-ink shadow-lg"
          aria-label="Show custom keypad"
        >
          <Keyboard className="h-4 w-4" />
        </button>
      ) : null}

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

      <ExercisePickerDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        mode="add"
        exercises={exerciseOptions}
        usedIds={usedIds}
        onChoose={handleAddExercise}
      />

      {/* Workout drawer ------------------------------------------------ */}
      {menuOpen ? (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMenuOpen(false);
          }}
        >
          <aside className="absolute inset-y-0 left-0 flex w-[82vw] max-w-[320px] flex-col border-r border-edge bg-panel pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-edge p-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">Session menu</p>
                <h2 className="mt-0.5 text-[15px] font-semibold text-ink">{session.name}</h2>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-ink" aria-label="Close menu">
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              <MenuLink href="/" icon={Home} label="Dashboard" onClick={() => setMenuOpen(false)} />
              <MenuLink href="/history" icon={History} label="Workout history" onClick={() => setMenuOpen(false)} />
              <MenuLink href="/settings" icon={Settings} label="Settings" onClick={() => setMenuOpen(false)} />
              <button
                type="button"
                onClick={() => update({ wakeLock: !settings.wakeLock })}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] text-muted hover:bg-panel-2 hover:text-ink"
              >
                <span className="flex items-center gap-2.5"><Flame className="h-4 w-4" /> Keep screen awake</span>
                <span className={cn("font-mono text-[10px] uppercase", settings.wakeLock ? "text-emerald-500" : "text-faint")}>
                  {settings.wakeLock ? "On" : "Off"}
                </span>
              </button>
            </nav>
            <div className="border-t border-edge p-3">
              <p className="px-3 pb-2 font-mono text-[9px] uppercase tracking-wider text-faint">
                {session.focus ?? "Training session"} · {formatDateLong(startedDate)} · {startedTime}
              </p>
              <button
                type="button"
                onClick={() => { setMenuOpen(false); openFinish(); }}
                className="live-btn-primary h-10 w-full"
              >
                <Check className="h-4 w-4" /> Finish workout
              </button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { setReorderMode((v) => !v); }}
                  className={cn("flex h-9 items-center justify-center gap-1.5 rounded-xl border text-[11px] font-semibold transition", reorderMode ? "border-ink bg-raised text-ink" : "border-edge text-muted hover:text-ink")}
                >
                  Reorder Exercises
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); setAddOpen(true); }}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-edge text-[11px] font-semibold text-muted transition hover:text-ink"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Exercise
                </button>
              </div>
              <button
                type="button"
                onClick={() => { setMenuOpen(false); setDiscardOpen(true); }}
                className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-danger/40 text-[12px] font-semibold text-danger transition hover:bg-danger/10"
              >
                <X className="h-4 w-4" /> Cancel / Discard Workout
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Cancel / Discard Workout confirmation */}
      {discardOpen ? (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) setDiscardOpen(false); }}>
          <div className="w-full max-w-sm rounded-2xl border border-edge bg-panel p-5" role="dialog" aria-modal="true">
            <h2 className="text-[16px] font-semibold text-ink">Discard Workout?</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              All sets logged in this session will be permanently erased and not added to History.
            </p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setDiscardOpen(false)} className="btn-secondary h-10 flex-1 text-xs" disabled={discarding}>
                Keep Training
              </button>
              <button type="button" onClick={handleDiscard} disabled={discarding} className="btn h-10 flex-1 bg-danger text-on-solid text-xs disabled:opacity-50">
                {discarding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Discard Workout
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {rest ? (
        <RestTimer
          rest={rest}
          soundEnabled={settings.restSound}
          onToggleSound={() => update({ restSound: !settings.restSound })}
          onAdjust={adjustRest}
          onDismiss={() => setRest(null)}
          vibrationEnabled={settings.restVibration}
        />
      ) : null}

      {/* Finish modal -------------------------------------------------- */}
      {finishOpen ? (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setFinishOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="finish-title"
            className="max-h-[92dvh] w-full max-w-md animate-slide-up overflow-y-auto rounded-t-3xl border border-edge bg-panel p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Session review</p>
                <h2 id="finish-title" className="mt-1.5 text-xl font-semibold tracking-[-0.025em] text-ink">
                  Finish {session.name}?
                </h2>
              </div>
              <button type="button" onClick={() => setFinishOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-faint transition-colors hover:bg-panel-2 hover:text-ink" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {[
                { label: "Duration", value: formatTimer(elapsed) },
                { label: "Working sets", value: `${summary.workingSets}`, sub: `${summary.warmupSets} warm-ups` },
                { label: "Tonnage", value: volumeLabel(summary.tonnage, unit) },
                { label: "PR sets", value: `${summary.prs}`, sub: `${summary.completedExercises}/${exercises.length} exercises` },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-edge bg-panel-2 p-3.5">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">{stat.label}</p>
                  <p className="mt-1.5 font-mono text-lg font-semibold tracking-tight text-ink tabular-nums">{stat.value}</p>
                  {stat.sub ? <p className="mt-0.5 font-mono text-[8px] uppercase tracking-wider text-faint">{stat.sub}</p> : null}
                </div>
              ))}
            </div>

            {summary.workingSets === 0 ? (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5">
                <CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                <p className="text-[10.5px] leading-relaxed text-amber-700 dark:text-amber-200">
                  Log at least one working set to save the session, or discard it below.
                </p>
              </div>
            ) : null}

            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={handleFinish} disabled={finishing || discarding} className="live-btn-primary h-11 w-full text-sm">
                {finishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Save & finish session
              </button>
              <button type="button" onClick={() => setFinishOpen(false)} className="btn-secondary h-10 w-full text-xs" disabled={finishing || discarding}>
                Keep training
              </button>
            </div>

            <div className="mt-4 border-t border-edge pt-3">
              {!discardArmed ? (
                <button type="button" onClick={() => setDiscardArmed(true)} className="w-full text-center font-mono text-[9px] uppercase tracking-[0.14em] text-faint transition-colors hover:text-danger">
                  Discard session
                </button>
              ) : (
                <div className="animate-fade-in rounded-xl border border-danger/30 bg-danger/10 p-3">
                  <p className="text-[11px] leading-relaxed text-danger">
                    This deletes all {summary.workingSets + summary.warmupSets} logged sets for this session. This cannot be undone.
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button type="button" onClick={() => setDiscardArmed(false)} className="btn-secondary h-9 flex-1 text-[11px]">Cancel</button>
                    <button type="button" onClick={handleDiscard} disabled={discarding || finishing} className="btn h-9 flex-1 bg-danger/15 text-[11px] text-danger hover:bg-danger/20">
                      {discarding ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                      Delete session
                    </button>
                  </div>
                </div>
              )}
            </div>

            <p className="mt-3 flex items-center justify-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              <Timer className="h-3 w-3" /> Sets are already saved to your local database
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  onClick,
}: {
  href: string;
  icon: typeof Home;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] text-muted transition-colors hover:bg-panel-2 hover:text-ink">
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-2 py-2 text-center">
      <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">{label}</p>
      <p className="mt-1 truncate font-mono text-[14px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-ink sm:text-[16px]">
        {value}
      </p>
    </div>
  );
}

function SetTableRow({
  row,
  draft,
  unit,
  effortScale,
  customKeypad,
  activeField,
  pending,
  onDraft,
  onEdit,
  onToggle,
  onCopy,
  onApplyTarget,
  onWarmupCommit,
  onTag,
  onSide,
  onDelete,
}: {
  row: SetRow;
  draft: Draft;
  unit: "kg" | "lb";
  effortScale: "rir" | "rpe";
  customKeypad: boolean;
  activeField: "weight" | "reps" | null;
  pending: boolean;
  onDraft: (patch: Partial<Draft>) => void;
  onEdit: (field: "weight" | "reps") => void;
  onToggle: () => void;
  onCopy: () => void;
  onApplyTarget: () => void;
  onWarmupCommit?: () => void;
  onTag: (tag: SetTag) => void;
  onSide: () => void;
  onDelete: () => void;
}) {
  const isWarmup = row.kind === "warmup";
  const editable = !row.log || isWarmup;
  const effort = effortScale === "rir" ? draft.rir : draft.rpe;
  const tone = effortTone(draft.rir);
  const [dx, setDx] = useState(0);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  function onPointerDown(event: React.PointerEvent) {
    startRef.current = { x: event.clientX, y: event.clientY };
    suppressClick.current = false;
  }
  function onPointerMove(event: React.PointerEvent) {
    const start = startRef.current;
    if (!start) return;
    const mdx = event.clientX - start.x;
    const mdy = event.clientY - start.y;
    if (Math.abs(mdx) < 8) return;
    // Horizontal swipe only; ignore vertical scrolling + don't fight the top exercise strip.
    if (Math.abs(mdx) > Math.abs(mdy) * 1.4) {
      suppressClick.current = true;
      setDx(Math.max(-96, Math.min(0, mdx)));
    }
  }
  function onPointerUp() {
    if (!startRef.current) return;
    if (dx <= -64) onDelete();
    startRef.current = null;
    setDx(0);
  }

  return (
    <div
      className="relative overflow-hidden"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ touchAction: "pan-y" }}
    >
      {/* reveal on swipe-left */}
      <button
        type="button"
        onClick={onDelete}
        aria-label={isWarmup ? `Delete warm-up ${row.index}` : `Delete set ${row.index}`}
        className={cn(
          "absolute inset-y-0 right-0 z-0 flex w-[96px] items-center justify-center bg-danger text-[11px] font-semibold text-on-solid transition-opacity",
          dx < -8 ? "opacity-100" : "opacity-0",
        )}
        tabIndex={-1}
      >
        Delete
      </button>
      <div
        className={cn(
          "relative z-10 grid grid-cols-[30px_minmax(52px,1fr)_64px_42px_34px_30px] items-center gap-1.5 bg-inherit px-1.5 py-1.5 transition-colors",
          isWarmup && "bg-amber-500/[0.035]",
          row.log && !isWarmup && "bg-ink/[0.025]",
        )}
        style={{ transform: `translateX(${dx}px)`, background: dx < -8 ? undefined : "var(--color-panel)" }}
        onClickCapture={(e) => { if (suppressClick.current) { e.stopPropagation(); suppressClick.current = false; } }}
      >
      <span className={cn("font-mono text-[10px] font-semibold tabular-nums", isWarmup ? "text-amber-600 dark:text-amber-300" : row.log ? "text-muted" : "text-faint")}>
        {isWarmup ? `W${row.index}` : row.index}
      </span>

      <button
        type="button"
        onClick={isWarmup ? onCopy : row.log ? onCopy : onApplyTarget}
        disabled={!row.previousSet && !row.log && !row.target.weight}
        title={row.log ? "Copy last session" : "Apply auto target"}
        className="min-w-0 text-left disabled:cursor-default"
      >
        <span className="block truncate font-mono text-[10.5px] font-medium tabular-nums text-ink">
          {row.log || row.target.weight
            ? `${row.log ? displayWeight(row.log.weight, unit) : row.target.weight} × ${row.log ? row.log.reps : row.target.reps}`
            : "—"}
        </span>
        <span className={cn("mt-0.5 flex items-center gap-0.5 truncate font-mono text-[8px] uppercase tracking-wide", row.target.label.startsWith("+") ? "text-emerald-600 dark:text-emerald-400" : "text-faint")}>
          {row.target.label.startsWith("+") ? <TrendingUp className="h-2.5 w-2.5" /> : null}
          {row.log ? "logged" : row.target.label}
          {row.previousSet ? ` · Prev ${displayWeight(row.previousSet.weight, unit)} × ${row.previousSet.reps}${row.previousSet.rpe != null ? ` @ ${rpeToRir(row.previousSet.rpe)} RIR` : ""}` : ""}
        </span>
      </button>

      <input
        type="text"
        inputMode={customKeypad && activeField === "weight" ? "none" : "decimal"}
        value={draft.weight}
        readOnly={customKeypad && activeField === "weight"}
        onFocus={(event) => {
          onEdit("weight");
          event.currentTarget.select();
        }}
        onChange={(event) => onDraft({ weight: event.target.value })}
        onBlur={() => onWarmupCommit?.()}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            // Enter on weight -> move to reps; then confirm.
            const reps = event.currentTarget.parentElement?.querySelector<HTMLInputElement>("input[aria-label$=' reps']");
            if (reps) { reps.focus(); reps.select(); }
            else if (isWarmup && row.log) onWarmupCommit?.();
            else onToggle();
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            const step = unit === "lb" ? 5 : 2.5;
            const cur = Number(event.currentTarget.value) || 0;
            onDraft({ weight: String(Math.round((cur + step) * 100) / 100) });
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            const step = unit === "lb" ? 5 : 2.5;
            const cur = Number(event.currentTarget.value) || 0;
            onDraft({ weight: String(Math.max(0, Math.round((cur - step) * 100) / 100)) });
          }
        }}
        disabled={!editable || pending}
        placeholder={unit}
        aria-label={`${isWarmup ? `Warm-up ${row.index}` : `Set ${row.index}`} weight in ${unit}`}
        data-active={activeField === "weight"}
        className="live-input w-full px-1"
      />

      <input
        type="text"
        inputMode={customKeypad && activeField === "reps" ? "none" : "numeric"}
        value={draft.reps}
        readOnly={customKeypad && activeField === "reps"}
        onFocus={(event) => {
          onEdit("reps");
          event.currentTarget.select();
        }}
        onChange={(event) => onDraft({ reps: event.target.value })}
        onBlur={() => onWarmupCommit?.()}
        onKeyDown={(event) => {
          const key = event.key;
          if (key === "Enter") {
            event.preventDefault();
            if (isWarmup && row.log) onWarmupCommit?.();
            else onToggle();
          } else if (key === "ArrowUp") {
            event.preventDefault();
            onDraft({ reps: String((Number(event.currentTarget.value) || 0) + 1) });
          } else if (key === "ArrowDown") {
            event.preventDefault();
            onDraft({ reps: String(Math.max(0, (Number(event.currentTarget.value) || 0) - 1)) });
          } else if (!isWarmup && /^[0-6]$/.test(key)) {
            // RIR hotkeys 0-6 when reps/RIR focused.
            onDraft({ rir: Number(key) });
          } else if (!isWarmup && (key === "f" || key === "F")) {
            event.preventDefault();
            onTag("F");
          } else if (!isWarmup && (key === "p" || key === "P")) {
            event.preventDefault();
            onTag("P");
          }
        }}
        disabled={!editable || pending}
        placeholder="reps"
        aria-label={`${isWarmup ? `Warm-up ${row.index}` : `Set ${row.index}`} reps`}
        data-active={activeField === "reps"}
        className="live-input w-full px-1"
      />

      <div className="relative justify-self-end">
        <button
          type="button"
          onClick={onToggle}
          disabled={pending}
          aria-label={row.log ? `Completed ${isWarmup ? `warm-up ${row.index}` : `set ${row.index}`}` : `Complete ${isWarmup ? `warm-up ${row.index}` : `set ${row.index}`}`}
          title={row.log ? "Completed" : "Complete set"}
          className={cn(
            "grid h-8 w-8 place-items-center rounded-lg border transition-all disabled:opacity-50",
            row.log
              ? isWarmup
                ? "border-amber-500/40 bg-amber-500/20 text-amber-600 dark:text-amber-300"
                : "border-ink bg-ink text-canvas"
              : isWarmup
                ? "border-amber-500/30 bg-amber-500/5 text-amber-600/60 hover:bg-amber-500/15 dark:text-amber-300/60"
                : "border-edge bg-panel-2 text-faint hover:border-ink/40 hover:text-ink",
          )}
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
        </button>
        {effort != null && !isWarmup ? (
          <span className={cn("pointer-events-none absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full border px-0.5 font-mono text-[8px] font-bold tabular-nums", tone.active)}>
            {effortScale === "rir" ? draft.rir : formatRpe(draft.rpe)}
          </span>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onDelete}
        disabled={pending}
        aria-label={isWarmup ? `Delete warm-up ${row.index}` : `Delete set ${row.index}`}
        title={isWarmup ? "Delete warm-up set" : "Delete set"}
        className="grid h-8 w-8 place-items-center rounded-lg border border-edge text-muted transition-colors hover:border-danger hover:bg-danger/10 hover:text-danger disabled:opacity-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      {!isWarmup ? (
        <div className="col-span-full -mt-0.5 flex items-center gap-1 overflow-x-auto pl-[34px] scrollbar-none">
          {(["F", "P", "MYO", "SS"] as SetTag[]).map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTag(tag)}
              aria-pressed={draft.tags.includes(tag)}
              className={cn(
                "rounded-full border px-1.5 py-0.5 font-mono text-[7.5px] font-semibold tracking-wide transition-colors",
                draft.tags.includes(tag)
                  ? "border-ink bg-ink text-canvas"
                  : "border-edge text-faint hover:border-edge-strong hover:text-ink",
              )}
              title={tag === "F" ? "Failure" : tag === "P" ? "Partials" : tag === "MYO" ? "Myo-reps" : "Superset"}
            >
              {tag}
            </button>
          ))}
          <button
            type="button"
            onClick={onSide}
            className={cn(
              "rounded-full border px-1.5 py-0.5 font-mono text-[7.5px] font-semibold tracking-wide transition-colors",
              draft.side !== "both"
                ? "border-ink bg-ink text-canvas"
                : "border-edge text-faint hover:border-edge-strong hover:text-ink",
            )}
            title="Left / right unilateral set"
          >
            {draft.side === "left" ? "L" : draft.side === "right" ? "R" : "L/R"}
          </button>
        </div>
      ) : null}
    </div>
    </div>
  );
}

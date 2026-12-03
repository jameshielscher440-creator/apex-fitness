"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  TRAINING_STORAGE_KEY,
  createSeedState,
  loadTrainingState,
  mergeSeedCatalog,
  mergeTrainingStates,
  normalizeTrainingBackup,
  persistTrainingState,
} from "@/lib/apex/store";
import type {
  CreateWorkoutInput,
  MutationResult,
  SaveWorkoutInput,
  TrainingState,
} from "@/lib/apex/types";
import {
  activateProgram as activateProgramMutation,
  addSessionExercise as addSessionExerciseMutation,
  createCustomExercise as createCustomExerciseMutation,
  createCustomSplit as createCustomSplitMutation,
  createProgram as createProgramMutation,
  createWorkout as createWorkoutMutation,
  deleteSetLog as deleteSetLogMutation,
  deleteSession as deleteSessionMutation,
  restoreSetLog as restoreSetLogMutation,
  deleteWorkout as deleteWorkoutMutation,
  deleteProgram as deleteProgramMutation,
  deleteExercise as deleteExerciseMutation,
  deleteAllSplits as deleteAllSplitsMutation,
  resetProgress as resetProgressMutation,
  wipeTrainingState as wipeTrainingStateMutation,
  discardSession as discardSessionMutation,
  finishSession as finishSessionMutation,
  generateFocusProgram as generateFocusProgramMutation,
  logSet as logSetMutation,
  saveReadinessCheckIn as saveReadinessCheckInMutation,
  saveWorkout as saveWorkoutMutation,
  setSessionExerciseNote as setSessionExerciseNoteMutation,
  startWorkout as startWorkoutMutation,
  swapSessionExercise as swapSessionExerciseMutation,
  toggleSetWarmup as toggleSetWarmupMutation,
  updateExercise as updateExerciseMutation,
  updateExerciseVideo as updateExerciseVideoMutation,
  updateWorkoutWarmup as updateWorkoutWarmupMutation,
} from "@/lib/apex/mutations";
import type { WarmupConfig } from "@/lib/warmup";
import type { ActiveSetLog, LogSetResult } from "@/lib/types";
import type { CustomSplit } from "@/lib/split-generator";
import { queuePush } from "@/lib/sync-engine";

interface ApexContextValue {
  state: TrainingState;
  ready: boolean;
  activateProgram: (programId: string) => MutationResult;
  createProgram: (input: {
    name: string;
    tagline?: string;
    description?: string;
    daysPerWeek: number;
    sortOrder?: number;
    isCustom?: boolean;
  }) => MutationResult<{ programId: string }>;
  createWorkout: (
    input: CreateWorkoutInput & { programId?: string | null },
  ) => MutationResult<{ workoutId: string; programId: string }>;
  saveWorkout: (workoutId: string, input: SaveWorkoutInput) => MutationResult<{ programId: string }>;
  deleteWorkout: (workoutId: string) => MutationResult<{ programId: string; isCustom: boolean }>;
  deleteProgram: (programId: string) => MutationResult<{ programId: string }>;
  deleteExercise: (exerciseId: string) => MutationResult<{ exerciseId: string }>;
  deleteAllSplits: () => MutationResult;
  resetProgress: () => MutationResult;
  wipeTrainingState: () => MutationResult;
  startWorkout: (workoutId: string) => MutationResult<{ sessionId: string; resumed: boolean }>;
  logSet: (input: {
    sessionId: string;
    exerciseId: string;
    setNumber: number;
    weight: number;
    reps: number;
    rpe: number | null;
    rir?: number | null;
    tags?: ActiveSetLog["tags"];
    side?: ActiveSetLog["side"];
    isWarmup: boolean;
    warmupIndex?: number | null;
  }) => LogSetResult;
  addSessionExercise: (sessionId: string, exerciseId: string) => MutationResult<{
    workoutExerciseId: string;
    exerciseId: string;
  }>;
  setSessionExerciseNote: (
    sessionId: string,
    workoutExerciseId: string,
    note: string,
  ) => MutationResult<{ note: string }>;
  deleteSetLog: (setLogId: string) => MutationResult;
  restoreSetLog: (log: Parameters<typeof restoreSetLogMutation>[0], sessionId: string) => MutationResult;
  toggleSetWarmup: (
    setLogId: string,
    isWarmup: boolean,
  ) => { ok: true; log: ActiveSetLog; volume: number } | { ok: false; error: string };
  finishSession: (sessionId: string) => MutationResult<{ sessionId: string }>;
  discardSession: (sessionId: string) => MutationResult;
  deleteSession: (sessionId: string) => MutationResult<{ sessionId: string }>;  swapSessionExercise: (
    sessionId: string,
    workoutExerciseId: string,
    exerciseId: string,
  ) => MutationResult<{ exerciseId: string }>;
  updateWorkoutWarmup: (
    workoutId: string,
    workoutExerciseId: string,
    warmup: WarmupConfig,
    sessionId?: string,
  ) => MutationResult<{ warmup: WarmupConfig }>;
  createCustomExercise: (input: Parameters<typeof createCustomExerciseMutation>[0]) => MutationResult<{
    exerciseId: string;
  }>;
  updateExercise: (input: Parameters<typeof updateExerciseMutation>[0]) => MutationResult<{
    exerciseId: string;
  }>;
  updateExerciseVideo: (
    exerciseId: string,
    videoUrl: string | null,
  ) => MutationResult<{ videoUrl: string | null }>;
  generateFocusProgram: (
    input: Parameters<typeof generateFocusProgramMutation>[0],
  ) => MutationResult<{ programId: string }>;
  createCustomSplit: (split: CustomSplit) => MutationResult<{ programId: string }>;
  saveReadinessCheckIn: (
    input: Parameters<typeof saveReadinessCheckInMutation>[0],
  ) => MutationResult<{ id: string }>;
  exportState: () => TrainingState;
  importState: (backup: unknown) => MutationResult;
}

const ApexContext = createContext<ApexContextValue | null>(null);

export function ApexProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TrainingState | null>(null);
  const [ready, setReady] = useState(false);
  const stateRef = useRef<TrainingState | null>(null);

  const publish = useCallback((next: TrainingState) => {
    stateRef.current = next;
    setState(next);
    persistTrainingState(next);
    queuePush("training");
  }, []);

  const commit = useCallback(
    <T,>(result: MutationResult<T>): MutationResult<T> => {
      if (result.ok && result.state) publish(result.state);
      return result;
    },
    [publish],
  );

  const run = useCallback(
    <T,>(fn: (current: TrainingState) => MutationResult<T>): MutationResult<T> => {
      const current = stateRef.current;
      if (!current) return { ok: false, error: "Training data is still loading." };
      return commit(fn(current));
    },
    [commit],
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      let loaded = await loadTrainingState();
      if (!loaded) {
        try {
          const response = await fetch("/api/training/legacy-export", { cache: "no-store" });
          if (response.ok) {
            const payload = await response.json();
            const normalized = normalizeTrainingBackup(payload?.backup ?? payload);
            if (normalized && (normalized.exercises.length || normalized.programs.length)) {
              loaded = mergeTrainingStates(createSeedState(), normalized);
            }
          }
        } catch {
          // Vercel / offline: start from the shipped catalog.
        }
      }
      const base = loaded ? mergeSeedCatalog(loaded) : createSeedState();
      if (cancelled) return;
      stateRef.current = base;
      setState(base);
      setReady(true);
      persistTrainingState(base);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const apply = (next: TrainingState) => {
      stateRef.current = next;
      setState(next);
    };
    const onMerged = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string; state?: TrainingState }>).detail;
      if (detail?.key === "training" && detail.state) apply(detail.state);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== TRAINING_STORAGE_KEY || !event.newValue) return;
      try {
        const next = JSON.parse(event.newValue) as TrainingState;
        if (next?.schemaVersion === 2) apply(next);
      } catch {
        // ignore corrupt cross-tab payload
      }
    };
    window.addEventListener("apex:training-merged", onMerged);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("apex:training-merged", onMerged);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const value = useMemo<ApexContextValue | null>(() => {
    if (!state) return null;
    return {
      state,
      ready,
      activateProgram: (programId) => run((current) => activateProgramMutation(programId, current)),
      createProgram: (input) => run((current) => createProgramMutation(input, current)),
      createWorkout: (input) => run((current) => createWorkoutMutation(input, current)),
      saveWorkout: (workoutId, input) => run((current) => saveWorkoutMutation(workoutId, input, current)),
      deleteWorkout: (workoutId) => run((current) => deleteWorkoutMutation(workoutId, current)),
      deleteProgram: (programId) => run((current) => deleteProgramMutation(programId, current)),
      deleteExercise: (exerciseId) => run((current) => deleteExerciseMutation(exerciseId, current)),
      deleteAllSplits: () => run((current) => deleteAllSplitsMutation(current)),
      resetProgress: () => run((current) => resetProgressMutation(current)),
      wipeTrainingState: () => run((current) => wipeTrainingStateMutation(current)),
      startWorkout: (workoutId) => run((current) => startWorkoutMutation(workoutId, current)),
      logSet: (input) => {
        const result = run((current) => logSetMutation(input, current));
        if (!result.ok) return { ok: false, error: result.error ?? "Could not log the set." };
        return result.value as LogSetResult;
      },
      addSessionExercise: (sessionId, exerciseId) =>
        run((current) => addSessionExerciseMutation(sessionId, exerciseId, current)),
      setSessionExerciseNote: (sessionId, workoutExerciseId, note) =>
        run((current) =>
          setSessionExerciseNoteMutation(sessionId, workoutExerciseId, note, current),
        ),
      deleteSetLog: (setLogId) => run((current) => deleteSetLogMutation(setLogId, current)),
      restoreSetLog: (log, sessionId) => run((current) => restoreSetLogMutation(log, sessionId, current)),
      toggleSetWarmup: (setLogId, isWarmup) => {
        const result = run((current) => toggleSetWarmupMutation(setLogId, isWarmup, current));
        if (!result.ok) return { ok: false, error: result.error ?? "Could not update the set." };
        return result.value as { ok: true; log: ActiveSetLog; volume: number };
      },
      finishSession: (sessionId) => run((current) => finishSessionMutation(sessionId, current)),
      discardSession: (sessionId) => run((current) => discardSessionMutation(sessionId, current)),
      deleteSession: (sessionId) => run((current) => deleteSessionMutation(sessionId, current)),
      swapSessionExercise: (sessionId, workoutExerciseId, exerciseId) =>
        run((current) =>
          swapSessionExerciseMutation(sessionId, workoutExerciseId, exerciseId, current),
        ),
      updateWorkoutWarmup: (workoutId, workoutExerciseId, warmup, sessionId) =>
        run((current) =>
          updateWorkoutWarmupMutation(
            workoutId,
            workoutExerciseId,
            warmup,
            current,
            sessionId,
          ),
        ),
      createCustomExercise: (input) =>
        run((current) => createCustomExerciseMutation(input, current)),
      updateExercise: (input) => run((current) => updateExerciseMutation(input, current)),
      updateExerciseVideo: (exerciseId, videoUrl) =>
        run((current) => updateExerciseVideoMutation(exerciseId, videoUrl, current)),
      generateFocusProgram: (input) =>
        run((current) => generateFocusProgramMutation(input, current)),
      createCustomSplit: (split) => run((current) => createCustomSplitMutation(split, current)),
      saveReadinessCheckIn: (input) =>
        run((current) => saveReadinessCheckInMutation(input, current)),
      exportState: () => stateRef.current ?? state,
      importState: (backup) => {
        const normalized = normalizeTrainingBackup(backup);
        if (!normalized) return { ok: false, error: "Invalid training backup." };
        const current = stateRef.current;
        if (!current) return { ok: false, error: "Training data is still loading." };
        const merged = mergeTrainingStates(current, normalized);
        publish(merged);
        return { ok: true, state: merged };
      },
    };
  }, [state, ready, run, publish]);

  if (!value) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-edge border-t-cyan-300" />
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            Loading training data
          </p>
        </div>
      </div>
    );
  }

  return <ApexContext.Provider value={value}>{children}</ApexContext.Provider>;
}

export function useApex(): ApexContextValue {
  const context = useContext(ApexContext);
  if (!context) throw new Error("useApex must be used within ApexProvider");
  return context;
}

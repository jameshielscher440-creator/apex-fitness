import { MUSCLE_GROUPS, RPE_OPTIONS } from "@/lib/constants";
import { epley1RM } from "@/lib/utils";
import { normalizeVideoUrl } from "@/lib/youtube";
import { sanitizeSplit, type CustomSplit, type SplitDay } from "@/lib/split-generator";
import type {
  CreateWorkoutInput,
  ExerciseRecord,
  MutationResult,
  ProgramRecord,
  ReadinessRecord,
  SaveWorkoutInput,
  SessionRecord,
  SetLogRecord,
  TrainingState,
  WorkoutExerciseRecord,
  WorkoutRecord,
} from "./types";
import { bumpState, createSeedState, newId } from "./store";
import { normalizeExerciseSource } from "./types";
import type { ActiveSetLog, LogSetResult, SetSide, SetTag } from "@/lib/types";
import {
  defaultWarmupFor,
  sanitizeWarmupConfig,
  type WarmupConfig,
} from "@/lib/warmup";

function ok<T>(state: TrainingState, value?: T): MutationResult<T> {
  return { ok: true, state: bumpState(state), value };
}

function fail<T>(error: string): MutationResult<T> {
  return { ok: false, error };
}

function nowISO() {
  return new Date().toISOString();
}

function normalizeRpe(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  const rounded = Math.round(numeric * 2) / 2;
  return RPE_OPTIONS.includes(rounded) ? rounded : null;
}

function validateRows(
  rows: Array<{
    exerciseId: string;
    targetSets: number;
    repsMin: number;
    repsMax: number;
    rpeMin: number;
    rpeMax: number;
    restSeconds: number;
    notes: string;
    warmup: WarmupConfig;
  }>,
) {
  if (!rows.length) return { ok: false as const, error: "Add at least one exercise." };
  if (rows.length > 16) return { ok: false as const, error: "A workout can have at most 16 exercises." };
  const ids = new Set<string>();
  for (const row of rows) {
    if (!row.exerciseId) return { ok: false as const, error: "Choose an exercise for every row." };
    if (ids.has(row.exerciseId)) return { ok: false as const, error: "Each exercise can only appear once per workout." };
    ids.add(row.exerciseId);
    const sets = Math.round(Number(row.targetSets));
    const repsMin = Math.round(Number(row.repsMin));
    const repsMax = Math.round(Number(row.repsMax));
    const rest = Math.round(Number(row.restSeconds));
    const rpeMin = Math.round(Number(row.rpeMin) * 2) / 2;
    const rpeMax = Math.round(Number(row.rpeMax) * 2) / 2;
    if (!row.warmup || !["none", "auto", "custom"].includes(row.warmup.mode)) {
      return { ok: false as const, error: "Choose a warm-up mode for every exercise." };
    }
    if (!Number.isFinite(sets) || sets < 1 || sets > 6) return { ok: false as const, error: "Target sets must be between 1 and 6." };
    if (!Number.isFinite(repsMin) || !Number.isFinite(repsMax) || repsMin < 1 || repsMax > 50 || repsMin > repsMax) {
      return { ok: false as const, error: "Check the rep ranges — minimum must not exceed maximum." };
    }
    if (!RPE_OPTIONS.includes(rpeMin) || !RPE_OPTIONS.includes(rpeMax) || rpeMin > rpeMax) {
      return { ok: false as const, error: "RPE targets must be between 6 and 10 and in the correct order." };
    }
    if (!Number.isFinite(rest) || rest < 15 || rest > 600) {
      return { ok: false as const, error: "Rest must be between 15 and 600 seconds." };
    }
    row.targetSets = sets;
    row.repsMin = repsMin;
    row.repsMax = repsMax;
    row.rpeMin = rpeMin;
    row.rpeMax = rpeMax;
    row.restSeconds = rest;
    row.notes = (row.notes ?? "").trim().slice(0, 500);
  }
  return { ok: true as const };
}

function cloneState(state: TrainingState): TrainingState {
  return {
    ...state,
    exercises: state.exercises.map((exercise) => ({ ...exercise })),
    programs: state.programs.map((program) => ({
      ...program,
      workouts: program.workouts.map((workout) => ({
        ...workout,
        exercises: workout.exercises.map((row) => ({
          ...row,
          warmup: row.warmup
            ? { ...row.warmup, sets: row.warmup.sets.map((step) => ({ ...step })) }
            : row.warmup,
        })),
      })),
    })),
    sessions: state.sessions.map((session) => ({
      ...session,
      swaps: session.swaps ? { ...session.swaps } : session.swaps,
      warmupOverrides: session.warmupOverrides
        ? Object.fromEntries(
            Object.entries(session.warmupOverrides).map(([key, config]) => [
              key,
              { ...config, sets: config.sets.map((step) => ({ ...step })) },
            ]),
          )
        : session.warmupOverrides,
      setLogs: session.setLogs.map((log) => ({ ...log })),
    })),
    readiness: state.readiness.map((entry) => ({ ...entry })),
    deleted: { ...state.deleted },
  };
}

function findWorkout(state: TrainingState, workoutId: string) {
  for (const program of state.programs) {
    const workout = program.workouts.find((item) => item.id === workoutId);
    if (workout) return { program, workout };
  }
  return null;
}

function activeSessionOf(state: TrainingState): SessionRecord | null {
  return (
    state.sessions
      .filter((session) => !session.completedAt)
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0] ?? null
  );
}

function completedSessions(state: TrainingState): SessionRecord[] {
  return state.sessions.filter((session) => session.completedAt);
}

function exerciseName(state: TrainingState, exerciseId: string) {
  return state.exercises.find((exercise) => exercise.id === exerciseId)?.name ?? "Exercise";
}

function warmupForRow(
  state: TrainingState,
  exerciseId: string,
  warmup: WarmupConfig,
  isFirst: boolean,
): WarmupConfig {
  const exercise = state.exercises.find((item) => item.id === exerciseId);
  const fallback = defaultWarmupFor(
    exercise ?? { name: "Exercise", equipment: "Other" },
    isFirst,
  );
  return sanitizeWarmupConfig(warmup, fallback);
}

function allTimeBest(state: TrainingState, exerciseId: string): number {
  return completedSessions(state).reduce((best, session) => {
    for (const log of session.setLogs) {
      if (log.exerciseId === exerciseId && !log.isWarmup && log.weight > 0) {
        best = Math.max(best, epley1RM(log.weight, log.reps));
      }
    }
    return best;
  }, 0);
}

function previousSessionFor(state: TrainingState, exerciseId: string, excludeSessionId?: string) {
  return completedSessions(state)
    .filter((session) => session.id !== excludeSessionId)
    .filter((session) => session.setLogs.some((log) => log.exerciseId === exerciseId && !log.isWarmup))
    .sort((a, b) => Date.parse(b.completedAt ?? "") - Date.parse(a.completedAt ?? ""))[0];
}

const SET_TAGS: SetTag[] = ["F", "P", "MYO", "SS"];
const SET_SIDES: SetSide[] = ["both", "left", "right"];

function sanitizeTags(value: unknown): SetTag[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.map((tag) => String(tag).toUpperCase()).filter((tag): tag is SetTag => SET_TAGS.includes(tag as SetTag))),
  );
}

function sanitizeSide(value: unknown): SetSide | null {
  return SET_SIDES.includes(value as SetSide) ? (value as SetSide) : null;
}

function serializeLog(log: SetLogRecord): ActiveSetLog {
  return {
    id: log.id,
    exerciseId: log.exerciseId,
    setNumber: log.setNumber,
    weight: log.weight,
    reps: log.reps,
    rpe: log.rpe,
    rir: log.rir ?? null,
    tags: log.tags ?? [],
    side: log.side ?? null,
    isWarmup: log.isWarmup,
    isPr: log.isPr,
    warmupIndex: log.warmupIndex ?? null,
    completedAt: log.completedAt,
  };
}

/* ------------------------------------------------------------------ */
/* Programs                                                            */
/* ------------------------------------------------------------------ */

export function createProgram(
  input: {
    name: string;
    tagline?: string;
    description?: string;
    daysPerWeek: number;
    sortOrder?: number;
    isCustom?: boolean;
  },
  state: TrainingState,
): MutationResult<{ programId: string }> {
  const name = (input.name ?? "").trim();
  if (!name) return fail("Give the program a name.");
  if (name.length > 80) return fail("Program name is too long.");
  const days = Math.round(Number(input.daysPerWeek));
  if (!Number.isFinite(days) || days < 1 || days > 7) return fail("Days per week must be between 1 and 7.");
  const next = cloneState(state);
  const stamp = nowISO();
  const program: ProgramRecord = {
    id: newId("program"),
    name,
    tagline: (input.tagline ?? "").trim().slice(0, 120),
    description: (input.description ?? "").trim().slice(0, 500),
    daysPerWeek: days,
    isActive: false,
    isCustom: input.isCustom ?? true,
    sortOrder: input.sortOrder ?? 99,
    createdAt: stamp,
    updatedAt: stamp,
    workouts: [],
  };
  next.programs.push(program);
  return ok(next, { programId: program.id });
}

export function activateProgram(programId: string, state: TrainingState): MutationResult {
  const program = state.programs.find((item) => item.id === programId);
  if (!program) return fail("Program not found.");
  if (program.isCustom && program.name === "Custom Workouts") {
    return fail("Custom workouts are always available and do not need activation.");
  }
  const next = cloneState(state);
  const stamp = nowISO();
  next.programs = next.programs.map((item) => ({
    ...item,
    isActive: item.id === programId,
    updatedAt: item.id === programId || item.isActive ? stamp : item.updatedAt,
  }));
  return ok(next);
}

export function createWorkout(
  input: CreateWorkoutInput & { programId?: string | null },
  state: TrainingState,
): MutationResult<{ workoutId: string; programId: string }> {
  const name = (input.name ?? "").trim();
  if (!name) return fail("Give the workout a name.");
  if (name.length > 80) return fail("Workout name is too long.");
  const validation = validateRows(input.rows);
  if (!validation.ok) return validation;
  if (!input.rows.every((row) => state.exercises.some((exercise) => exercise.id === row.exerciseId))) {
    return fail("One or more exercises could not be found.");
  }

  const next = cloneState(state);
  const stamp = nowISO();
  let program = input.programId
    ? next.programs.find((item) => item.id === input.programId)
    : next.programs.find((item) => item.isCustom);
  if (input.programId && !program) return fail("Target program not found.");
  if (!program) {
    program = {
      id: newId("program"),
      name: "Custom Workouts",
      tagline: "Your own sessions",
      description: "Build a session from the exercise library, set your targets, and start training.",
      daysPerWeek: 0,
      isActive: false,
      isCustom: true,
      sortOrder: 3,
      createdAt: stamp,
      updatedAt: stamp,
      workouts: [],
    };
    next.programs.push(program);
  }

  const dayIndex = program.workouts.reduce((max, workout) => Math.max(max, workout.dayIndex), -1) + 1;
  const workout: WorkoutRecord = {
    id: newId("workout"),
    programId: program.id,
    name,
    focus: (input.focus ?? "").trim() || "Custom session",
    dayIndex,
    notes: (input.notes ?? "").trim().slice(0, 500) || null,
    createdAt: stamp,
    updatedAt: stamp,
    exercises: input.rows.map((row, index) => ({
      id: newId("we"),
      workoutId: "",
      exerciseId: row.exerciseId,
      order: index,
      targetSets: row.targetSets,
      repsMin: row.repsMin,
      repsMax: row.repsMax,
      rpeMin: row.rpeMin,
      rpeMax: row.rpeMax,
      restSeconds: row.restSeconds,
      notes: row.notes || null,
      warmup: warmupForRow(state, row.exerciseId, row.warmup, index === 0),
      updatedAt: stamp,
    })),
  };
  workout.exercises = workout.exercises.map((row) => ({ ...row, workoutId: workout.id }));
  program.workouts.push(workout);
  program.updatedAt = stamp;
  return ok(next, { workoutId: workout.id, programId: program.id });
}

export function saveWorkout(workoutId: string, input: SaveWorkoutInput, state: TrainingState): MutationResult<{ programId: string }> {
  const found = findWorkout(state, workoutId);
  if (!found) return fail("Workout not found.");
  const name = (input.name ?? "").trim();
  const focus = (input.focus ?? "").trim();
  if (!name) return fail("Give the workout a name.");
  if (name.length > 80) return fail("Workout name is too long.");
  const validation = validateRows(input.rows);
  if (!validation.ok) return validation;
  if (!input.rows.every((row) => state.exercises.some((exercise) => exercise.id === row.exerciseId))) {
    return fail("One or more exercises could not be found.");
  }
  const next = cloneState(state);
  const program = next.programs.find((item) => item.id === found.program.id);
  const workout = program?.workouts.find((item) => item.id === workoutId);
  if (!program || !workout) return fail("Workout not found.");
  const stamp = nowISO();
  workout.name = name;
  workout.focus = focus || "Custom session";
  workout.notes = (input.notes ?? "").trim().slice(0, 500) || null;
  workout.updatedAt = stamp;
  workout.exercises = input.rows.map((row, index) => ({
    id: row.id ?? newId("we"),
    workoutId,
    exerciseId: row.exerciseId,
    order: index,
    targetSets: row.targetSets,
    repsMin: row.repsMin,
    repsMax: row.repsMax,
    rpeMin: row.rpeMin,
    rpeMax: row.rpeMax,
    restSeconds: row.restSeconds,
    notes: row.notes || null,
    warmup: warmupForRow(state, row.exerciseId, row.warmup, index === 0),
    updatedAt: stamp,
  }));
  program.updatedAt = stamp;
  return ok(next, { programId: program.id });
}

/** Clear all logged progress (sessions, set history, readiness) but keep programs/exercises. */
export function resetProgress(state: TrainingState): MutationResult {
  const next = cloneState(state);
  const stamp = nowISO();
  const deleted = { ...(next.deleted ?? {}) };
  for (const session of state.sessions ?? []) {
    deleted[`session:${session.id}`] = stamp;
    for (const log of session.setLogs ?? []) deleted[`set:${log.id}`] = stamp;
  }
  for (const entry of state.readiness ?? []) deleted[`readiness:${entry.id}`] = stamp;
  next.sessions = [];
  next.readiness = [];
  next.deleted = deleted;
  next.updatedAt = stamp;
  next.revision = (state.revision ?? 0) + 1;
  next.hasResetToZero = true;
  return ok(next, null);
}

/** Full wipe to a blank state with no sample/test entries; everything existing + seeds are tombstoned. */
export function wipeTrainingState(state: TrainingState): MutationResult {
  const stamp = nowISO();
  const seed = createSeedState();
  const deleted: Record<string, string> = { ...(state.deleted ?? {}) };
  // Clear stale exercise tombstones so built-ins are always restored.
  for (const key of Object.keys(deleted)) if (key.startsWith("exercise:")) delete deleted[key];
  // Tombstone splits/workouts/sessions/readiness so cloud sync cannot restore them. NOT exercises.
  for (const program of state.programs ?? []) {
    deleted[`program:${program.id}`] = stamp;
    for (const workout of program.workouts ?? []) deleted[`workout:${workout.id}`] = stamp;
  }
  for (const session of state.sessions ?? []) {
    deleted[`session:${session.id}`] = stamp;
    for (const log of session.setLogs ?? []) deleted[`set:${log.id}`] = stamp;
  }
  for (const entry of state.readiness ?? []) deleted[`readiness:${entry.id}`] = stamp;
  // And every shipped seed program.
  for (const program of seed.programs) {
    deleted[`program:${program.id}`] = stamp;
    for (const workout of program.workouts) deleted[`workout:${workout.id}`] = stamp;
  }
  // Restore the full built-in library; keep user-created + AI exercises; drop nothing built-in.
  const existingIds = new Set(state.exercises.map((exercise) => exercise.id));
  const builtins = seed.exercises.filter((exercise) => !existingIds.has(exercise.id));
  const exercises = [...state.exercises, ...builtins].map(normalizeExerciseSource);
  const blank: TrainingState = {
    schemaVersion: 2,
    exercises,
    programs: [],
    sessions: [],
    readiness: [],
    deleted,
    updatedAt: stamp,
    revision: (state.revision ?? 0) + 1,
    hasResetToZero: true,
  };
  return ok(blank, null);
}

/** Remove every split/program (including active) leaving splits: [], activeSplitId: null. */
export function deleteAllSplits(state: TrainingState): MutationResult {
  const next = cloneState(state);
  const stamp = nowISO();
  const deleted = { ...(next.deleted ?? {}) };
  for (const program of state.programs ?? []) {
    deleted[`program:${program.id}`] = stamp;
    for (const workout of program.workouts ?? []) deleted[`workout:${workout.id}`] = stamp;
  }
  // Clear any in-progress sessions tied to removed splits.
  const removedWorkouts = new Set(
    (state.programs ?? []).flatMap((program) => program.workouts.map((workout) => workout.id)),
  );
  next.programs = [];
  next.sessions = next.sessions.filter(
    (session) => !(session.workoutId && removedWorkouts.has(session.workoutId) && !session.completedAt),
  );
  next.deleted = deleted;
  next.updatedAt = stamp;
  next.revision = (state.revision ?? 0) + 1;
  next.hasResetToZero = true;
  return ok(next, null);
}

export function deleteProgram(
  programId: string,
  state: TrainingState,
): MutationResult<{ programId: string }> {
  const program = state.programs.find((item) => item.id === programId);
  if (!program) return fail("Program not found.");
  const next = cloneState(state);
  next.programs = next.programs.filter((item) => item.id !== programId);
  // Tombstone the program and its workouts so they are not re-seeded or re-synced.
  const stamp = nowISO();
  next.deleted[`program:${programId}`] = stamp;
  for (const workout of program.workouts) {
    next.deleted[`workout:${workout.id}`] = stamp;
  }
  // Clear active sessions tied to this program's workouts.
  const workoutIds = new Set(program.workouts.map((w) => w.id));
  next.sessions = next.sessions.filter(
    (session) => !(session.workoutId && workoutIds.has(session.workoutId) && !session.completedAt),
  );
  // Activate another program, or leave none active (no re-seed).
  if (program.isActive) {
    const fallback = next.programs.find((item) => !item.isCustom) ?? next.programs[0];
    next.programs = next.programs.map((item) => ({
      ...item,
      isActive: item.id === (fallback?.id ?? ""),
    }));
  }
  next.updatedAt = stamp;
  return ok(next, { programId });
}

export function deleteWorkout(workoutId: string, state: TrainingState): MutationResult<{ programId: string; isCustom: boolean }> {  const found = findWorkout(state, workoutId);
  if (!found) return fail("Workout not found.");
  if (state.sessions.some((session) => session.workoutId === workoutId && !session.completedAt)) {
    return fail("Finish or discard the active session for this workout first.");
  }
  const next = cloneState(state);
  const program = next.programs.find((item) => item.id === found.program.id);
  if (!program) return fail("Workout not found.");
  program.workouts = program.workouts.filter((workout) => workout.id !== workoutId);
  program.updatedAt = nowISO();
  next.deleted[`workout:${workoutId}`] = nowISO();
  return ok(next, { programId: program.id, isCustom: program.isCustom });
}

export function updateWorkoutWarmup(
  workoutId: string,
  workoutExerciseId: string,
  warmup: WarmupConfig,
  state: TrainingState,
  sessionId?: string,
): MutationResult<{ warmup: WarmupConfig }> {
  const found = findWorkout(state, workoutId);
  if (!found) return fail("Workout not found.");
  const row = found.workout.exercises.find((item) => item.id === workoutExerciseId);
  if (!row) return fail("Exercise not found in this workout.");
  const exercise = state.exercises.find((item) => item.id === row.exerciseId);
  const fallback = defaultWarmupFor(
    exercise ?? { name: "Exercise", equipment: "Other" },
    row.order === 0,
  );
  const sanitized = sanitizeWarmupConfig(warmup, fallback);

  // A swapped exercise keeps its warm-up setup on the session so the
  // original workout template is never modified by a live swap.
  const session = sessionId
    ? state.sessions.find((item) => item.id === sessionId)
    : null;
  if (session && session.swaps?.[workoutExerciseId]) {
    const next = cloneState(state);
    const targetSession = next.sessions.find((item) => item.id === sessionId);
    if (!targetSession) return fail("Session not found.");
    targetSession.warmupOverrides = {
      ...(targetSession.warmupOverrides ?? {}),
      [workoutExerciseId]: sanitized,
    };
    targetSession.updatedAt = nowISO();
    return ok(next, { warmup: sanitized });
  }

  const next = cloneState(state);
  const program = next.programs.find((item) => item.id === found.program.id);
  const workout = program?.workouts.find((item) => item.id === workoutId);
  const target = workout?.exercises.find((item) => item.id === workoutExerciseId);
  if (!workout || !target) return fail("Workout not found.");
  const stamp = nowISO();
  target.warmup = sanitized;
  target.updatedAt = stamp;
  workout.updatedAt = stamp;
  return ok(next, { warmup: sanitized });
}

/* ------------------------------------------------------------------ */
/* Session lifecycle                                                   */
/* ------------------------------------------------------------------ */

export function swapSessionExercise(
  sessionId: string,
  workoutExerciseId: string,
  exerciseId: string,
  state: TrainingState,
): MutationResult<{ exerciseId: string }> {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("This session is already complete.");
  if (!session.workoutId) return fail("This session is not linked to a workout.");
  const found = findWorkout(state, session.workoutId);
  if (!found) return fail("Workout not found.");
  const row = found.workout.exercises.find((item) => item.id === workoutExerciseId);
  if (!row) return fail("Exercise not found in this workout.");
  const currentExerciseId = session.swaps?.[workoutExerciseId] ?? row.exerciseId;
  if (currentExerciseId === exerciseId) return fail("That exercise is already in this slot.");
  if (!state.exercises.some((item) => item.id === exerciseId)) return fail("Exercise not found.");
  if (session.setLogs.some((log) => log.exerciseId === currentExerciseId)) {
    return fail("Clear the logged sets for this exercise before swapping.");
  }
  const next = cloneState(state);
  const target = next.sessions.find((item) => item.id === sessionId);
  if (!target) return fail("Session not found.");
  target.swaps = { ...(target.swaps ?? {}), [workoutExerciseId]: exerciseId };
  if (target.warmupOverrides?.[workoutExerciseId]) {
    const overrides = { ...target.warmupOverrides };
    delete overrides[workoutExerciseId];
    target.warmupOverrides = Object.keys(overrides).length ? overrides : undefined;
  }
  target.updatedAt = nowISO();
  return ok(next, { exerciseId });
}

export function addSessionExercise(
  sessionId: string,
  exerciseId: string,
  state: TrainingState,
): MutationResult<{ workoutExerciseId: string; exerciseId: string }> {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("This session is already complete.");
  if (!session.workoutId) return fail("This session is not linked to a workout.");
  const found = findWorkout(state, session.workoutId);
  if (!found) return fail("Workout not found.");
  const exercise = state.exercises.find((item) => item.id === exerciseId);
  if (!exercise) return fail("Exercise not found.");
  const currentIds = new Set([
    ...found.workout.exercises.map((row) => session.swaps?.[row.id] ?? row.exerciseId),
    ...Object.values(session.swaps ?? {}),
  ]);
  if (currentIds.has(exerciseId)) return fail("That exercise is already in this workout.");
  const next = cloneState(state);
  const program = next.programs.find((item) => item.id === found.program.id);
  const workout = program?.workouts.find((item) => item.id === session.workoutId);
  if (!workout) return fail("Workout not found.");
  const stamp = nowISO();
  const workoutExerciseId = newId("wex");
  const order = workout.exercises.reduce((max, row) => Math.max(max, row.order), -1) + 1;
  workout.exercises.push({
    id: workoutExerciseId,
    workoutId: workout.id,
    exerciseId,
    order,
    targetSets: 3,
    repsMin: 8,
    repsMax: 12,
    rpeMin: 8,
    rpeMax: 9,
    restSeconds: 90,
    notes: null,
    warmup: defaultWarmupFor(exercise, order === 0),
    updatedAt: stamp,
  });
  workout.updatedAt = stamp;
  if (program) program.updatedAt = stamp;
  return ok(next, { workoutExerciseId, exerciseId });
}

export function setSessionExerciseNote(
  sessionId: string,
  workoutExerciseId: string,
  note: string,
  state: TrainingState,
): MutationResult<{ note: string }> {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("This session is already complete.");
  if (!session.workoutId) return fail("This session is not linked to a workout.");
  const found = findWorkout(state, session.workoutId);
  if (!found) return fail("Workout not found.");
  if (!found.workout.exercises.some((row) => row.id === workoutExerciseId)) {
    return fail("Exercise not found in this workout.");
  }
  const clean = note.trim().slice(0, 1000);
  const next = cloneState(state);
  const target = next.sessions.find((item) => item.id === sessionId);
  if (!target) return fail("Session not found.");
  const notes = { ...(target.exerciseNotes ?? {}) };
  if (clean) notes[workoutExerciseId] = clean;
  else delete notes[workoutExerciseId];
  target.exerciseNotes = Object.keys(notes).length ? notes : undefined;
  target.updatedAt = nowISO();
  return ok(next, { note: clean });
}

export function startWorkout(workoutId: string, state: TrainingState): MutationResult<{ sessionId: string; resumed: boolean }> {
  const existing = activeSessionOf(state);
  if (existing) return ok(state, { sessionId: existing.id, resumed: true });
  const found = findWorkout(state, workoutId);
  if (!found) return fail("That workout no longer exists.");
  const next = cloneState(state);
  const stamp = nowISO();
  const session: SessionRecord = {
    id: newId("session"),
    workoutId,
    name: found.workout.name,
    focus: found.workout.focus,
    startedAt: stamp,
    completedAt: null,
    durationSeconds: null,
    notes: null,
    createdAt: stamp,
    updatedAt: stamp,
    setLogs: [],
  };
  next.sessions.push(session);
  return ok(next, { sessionId: session.id, resumed: false });
}

export function logSet(
  input: {
    sessionId: string;
    exerciseId: string;
    setNumber: number;
    weight: number;
    reps: number;
    rpe: number | null;
    rir?: number | null;
    tags?: SetTag[];
    side?: SetSide | null;
    isWarmup: boolean;
    warmupIndex?: number | null;
  },
  state: TrainingState,
): MutationResult<LogSetResult> {
  const weight = Number(input.weight);
  const reps = Math.round(Number(input.reps));
  const setNumber = Math.round(Number(input.setNumber));
  const isWarmup = Boolean(input.isWarmup);
  const warmupIndex = isWarmup
    ? Math.round(Number(input.warmupIndex ?? setNumber))
    : null;
  if (!Number.isFinite(weight) || weight < 0 || weight > 2000) return fail("Enter a valid weight (0 for bodyweight).");
  if (!Number.isFinite(reps) || reps < 1 || reps > 100) return fail("Reps must be between 1 and 100.");
  if (!Number.isFinite(setNumber) || setNumber < 1 || setNumber > 40) return fail("That set number is out of range.");
  if (isWarmup && (!Number.isFinite(warmupIndex) || warmupIndex == null || warmupIndex < 1 || warmupIndex > 40)) {
    return fail("That warm-up row is out of range.");
  }
  const rpe = normalizeRpe(input.rpe);
  if (input.rpe != null && rpe == null) return fail("RPE must be between 6 and 10 in 0.5 steps.");
  const rawRir = input.rir == null ? null : Number(input.rir);
  const rir =
    rawRir != null && Number.isFinite(rawRir) ? Math.max(0, Math.min(6, Math.round(rawRir))) : null;
  const tags = sanitizeTags(input.tags).filter(() => !isWarmup);
  const side = isWarmup ? null : sanitizeSide(input.side);

  const session = state.sessions.find((item) => item.id === input.sessionId);
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("This session is already complete.");
  const exercise = state.exercises.find((item) => item.id === input.exerciseId);
  if (!exercise) return fail("Exercise not found.");
  if (session.workoutId) {
    const workout = findWorkout(state, session.workoutId)?.workout;
    const allowed = new Set([
      ...(workout?.exercises.map((row) => row.exerciseId) ?? []),
      ...Object.values(session.swaps ?? {}),
    ]);
    if (!allowed.has(input.exerciseId)) {
      return fail("This exercise is not part of the current workout.");
    }
  }

  const next = cloneState(state);
  const target = next.sessions.find((item) => item.id === input.sessionId);
  if (!target) return fail("Session not found.");

  const currentE1rm = isWarmup ? 0 : epley1RM(weight, reps);
  const historicalBest = allTimeBest(state, input.exerciseId);
  const previous = previousSessionFor(state, input.exerciseId);
  const previousBest = (previous?.setLogs ?? [])
    .filter((log) => log.exerciseId === input.exerciseId && !log.isWarmup)
    .reduce((best, log) => Math.max(best, epley1RM(log.weight, log.reps)), 0);
  const previousVolume = (previous?.setLogs ?? [])
    .filter((log) => log.exerciseId === input.exerciseId && !log.isWarmup)
    .reduce((sum, log) => sum + log.weight * log.reps, 0);
  const isPr = !isWarmup && weight > 0 && currentE1rm > historicalBest + 0.01;

  const stamp = nowISO();
  const existing = target.setLogs.find((log) => {
    if (log.exerciseId !== input.exerciseId) return false;
    if (Boolean(log.isWarmup) !== isWarmup) return false;
    if (isWarmup) {
      return (log.warmupIndex ?? log.setNumber) === warmupIndex;
    }
    return log.setNumber === setNumber;
  });
  let log: SetLogRecord;
  if (existing) {
    existing.weight = weight;
    existing.reps = reps;
    existing.rpe = rpe;
    existing.rir = rir;
    existing.tags = tags;
    existing.side = side;
    existing.isWarmup = isWarmup;
    existing.warmupIndex = warmupIndex;
    existing.isPr = isPr;
    existing.completedAt = stamp;
    existing.updatedAt = stamp;
    log = existing;
  } else {
    log = {
      id: newId("set"),
      sessionId: target.id,
      exerciseId: input.exerciseId,
      setNumber,
      weight,
      reps,
      rpe,
      rir,
      tags,
      side,
      isWarmup,
      warmupIndex,
      isPr,
      completedAt: stamp,
      updatedAt: stamp,
    };
    target.setLogs.push(log);
  }
  target.updatedAt = stamp;
  const volume = Math.round(
    target.setLogs
      .filter((item) => item.exerciseId === input.exerciseId && !item.isWarmup)
      .reduce((sum, item) => sum + item.weight * item.reps, 0),
  );
  const result: LogSetResult = {
    ok: true,
    log: serializeLog(log),
    isPr,
    e1rm: Math.round(currentE1rm * 10) / 10,
    previousBest: Math.round(previousBest * 10) / 10,
    volume,
    previousVolume: Math.round(previousVolume),
  };
  return ok(next, result);
}

export function deleteSetLog(setLogId: string, state: TrainingState): MutationResult {
  const next = cloneState(state);
  for (const session of next.sessions) {
    if (session.completedAt) continue;
    const index = session.setLogs.findIndex((log) => log.id === setLogId);
    if (index >= 0) {
      const removed = session.setLogs[index];
      const { exerciseId, isWarmup } = removed;
      session.setLogs.splice(index, 1);
      renumberSets(session, exerciseId, isWarmup);
      session.updatedAt = nowISO();
      next.deleted[`set:${setLogId}`] = nowISO();
      return ok(next);
    }
  }
  return fail("Set not found or session already complete.");
}

/** Re-add a previously deleted set (for Undo), clearing its tombstone, then renumber. */
export function restoreSetLog(
  log: Omit<SetLogRecord, "sessionId"> & Partial<Pick<SetLogRecord, "sessionId">>,
  sessionId: string,
  state: TrainingState,
): MutationResult {
  const next = cloneState(state);
  const session = next.sessions.find((item) => item.id === sessionId && !item.completedAt);
  if (!session) return fail("Set not found or session already complete.");
  if (!session.setLogs.some((item) => item.id === log.id)) {
    session.setLogs.push({ ...log, sessionId, updatedAt: nowISO() } as SetLogRecord);
  }
  renumberSets(session, log.exerciseId, Boolean(log.isWarmup));
  delete next.deleted[`set:${log.id}`];
  session.updatedAt = nowISO();
  return ok(next);
}

/** Sequentially renumber working sets (1..N) or warm-ups (W1..Wn) for one exercise; never mixes kinds. */
function renumberSets(session: SessionRecord, exerciseId: string, isWarmup: boolean) {
  const stamp = nowISO();
  const subset = session.setLogs
    .filter((log) => log.exerciseId === exerciseId && Boolean(log.isWarmup) === isWarmup)
    .sort((a, b) => (isWarmup ? (a.warmupIndex ?? a.setNumber) - (b.warmupIndex ?? b.setNumber) : a.setNumber - b.setNumber) || a.completedAt.localeCompare(b.completedAt));
  subset.forEach((log, idx) => {
    const n = idx + 1;
    const current = isWarmup ? (log.warmupIndex ?? log.setNumber) : log.setNumber;
    if (current !== n) {
      if (isWarmup) log.warmupIndex = n;
      else log.setNumber = n;
      log.updatedAt = stamp;
    }
  });
  session.setLogs.sort(
    (a, b) =>
      Number(b.isWarmup) - Number(a.isWarmup) ||
      (a.warmupIndex ?? a.setNumber) - (b.warmupIndex ?? b.setNumber) ||
      a.completedAt.localeCompare(b.completedAt),
  );
}

export function toggleSetWarmup(setLogId: string, isWarmup: boolean, state: TrainingState): MutationResult<{ log: ActiveSetLog; volume: number }> {
  const next = cloneState(state);
  for (const session of next.sessions) {
    if (session.completedAt) continue;
    const log = session.setLogs.find((item) => item.id === setLogId);
    if (!log) continue;
    log.isWarmup = Boolean(isWarmup);
    log.isPr = false;
    if (log.isWarmup) {
      const used = new Set(
        session.setLogs
          .filter(
            (item) =>
              item.id !== log.id &&
              item.exerciseId === log.exerciseId &&
              item.isWarmup,
          )
          .map((item) => item.warmupIndex ?? item.setNumber),
      );
      let index = log.warmupIndex ?? log.setNumber;
      while (used.has(index)) index += 1;
      log.warmupIndex = index;
    } else {
      log.warmupIndex = null;
    }
    if (!log.isWarmup && log.weight > 0) {
      const best = allTimeBest(state, log.exerciseId);
      log.isPr = epley1RM(log.weight, log.reps) > best + 0.01;
    }
    log.updatedAt = nowISO();
    session.updatedAt = nowISO();
    const volume = Math.round(
      session.setLogs
        .filter((item) => item.exerciseId === log.exerciseId && !item.isWarmup)
        .reduce((sum, item) => sum + item.weight * item.reps, 0),
    );
    return ok(next, { log: serializeLog(log), volume });
  }
  return fail("Set not found or session already complete.");
}

export function finishSession(sessionId: string, state: TrainingState): MutationResult<{ sessionId: string }> {
  const next = cloneState(state);
  const session = next.sessions.find((item) => item.id === sessionId);
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("This session is already complete.");
  if (session.setLogs.filter((log) => !log.isWarmup).length === 0) {
    return fail("Log at least one working set before finishing.");
  }
  const now = new Date();
  session.completedAt = now.toISOString();
  session.durationSeconds = Math.max(1, Math.round((now.getTime() - Date.parse(session.startedAt)) / 1000));
  session.updatedAt = now.toISOString();
  return ok(next, { sessionId });
}

export function discardSession(sessionId: string, state: TrainingState): MutationResult {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("Completed sessions cannot be discarded.");
  const next = cloneState(state);
  const stamp = nowISO();
  next.sessions = next.sessions.filter((item) => item.id !== sessionId);
  next.deleted[`session:${sessionId}`] = stamp;
  next.updatedAt = stamp;
  return ok(next);
}

/** Delete a completed workout session; all derived metrics recompute from remaining history. */
export function deleteSession(sessionId: string, state: TrainingState): MutationResult<{ sessionId: string }> {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session) return fail("Session not found.");
  const next = cloneState(state);
  const stamp = nowISO();
  next.sessions = next.sessions.filter((item) => item.id !== sessionId);
  next.deleted[`session:${sessionId}`] = stamp;
  for (const log of session.setLogs ?? []) next.deleted[`set:${log.id}`] = stamp;
  next.updatedAt = stamp;
  next.revision = (state.revision ?? 0) + 1;
  return ok(next, { sessionId });
}

/* ------------------------------------------------------------------ */
/* Custom exercise library                                             */
/* ------------------------------------------------------------------ */

export function createCustomExercise(
  input: {
    name: string;
    muscleGroup: string;
    secondaryMuscles?: string | null;
    equipment: string;
    cues: string;
    videoUrl?: string | null;
    tempo?: string | null;
    movementPattern?: string | null;
    stretchBias?: string | null;
    jointComfort?: string | null;
    commonMistakes?: string | null;
  },
  state: TrainingState,
): MutationResult<{ exerciseId: string }> {
  const name = (input.name ?? "").trim();
  if (!name) return fail("Give the exercise a name.");
  if (name.length > 80) return fail("Exercise name is too long.");
  const muscleGroup = MUSCLE_GROUPS.find((muscle) => muscle === input.muscleGroup);
  if (!muscleGroup) return fail("Choose a muscle group.");
  if (state.exercises.some((exercise) => exercise.name.toLowerCase() === name.toLowerCase())) {
    return fail("An exercise with that name already exists.");
  }
  const next = cloneState(state);
  const stamp = nowISO();
  const exercise: ExerciseRecord = {
    id: newId("exercise"),
    name,
    muscleGroup,
    secondaryMuscles: (input.secondaryMuscles ?? "").trim().slice(0, 200) || null,
    equipment: (input.equipment ?? "Other").slice(0, 40) || "Other",
    cues: (input.cues ?? "").trim().slice(0, 600),
    videoUrl: normalizeVideoUrl(input.videoUrl),
    tempo: (input.tempo ?? "").trim().slice(0, 40) || null,
    movementPattern: (input.movementPattern ?? "").trim().slice(0, 60) || null,
    stretchBias: (input.stretchBias ?? "").trim().slice(0, 60) || null,
    jointComfort: (input.jointComfort ?? "").trim().slice(0, 120) || null,
    commonMistakes: (input.commonMistakes ?? "").trim().slice(0, 600) || null,
    isCustom: true,
    source: "user",
    createdAt: stamp,
    updatedAt: stamp,
  };
  next.exercises.push(exercise);
  return ok(next, { exerciseId: exercise.id });
}

/** Delete a manually user-created exercise only; built-ins + AI are protected. */
export function deleteExercise(exerciseId: string, state: TrainingState): MutationResult<{ exerciseId: string }> {
  const exercise = state.exercises.find((item) => item.id === exerciseId);
  if (!exercise) return fail("Exercise not found.");
  const source = exercise.source ?? (exercise.isCustom ? "user" : "builtin");
  if (source !== "user") {
    return fail(source === "ai" ? "AI-generated exercises cannot be deleted." : "Built-in exercises cannot be deleted.");
  }
  const next = cloneState(state);
  next.exercises = next.exercises.filter((item) => item.id !== exerciseId);
  const stamp = nowISO();
  next.deleted[`exercise:${exerciseId}`] = stamp;
  // Remove references from any workouts.
  for (const program of next.programs) {
    for (const workout of program.workouts) {
      workout.exercises = workout.exercises.filter((row) => row.exerciseId !== exerciseId);
    }
  }
  next.updatedAt = stamp;
  return ok(next, { exerciseId });
}

export function updateExercise(
  input: {
    id: string;
    name: string;
    muscleGroup: string;
    secondaryMuscles?: string | null;
    equipment: string;
    cues: string;
    videoUrl?: string | null;
    tempo?: string | null;
    movementPattern?: string | null;
    stretchBias?: string | null;
    jointComfort?: string | null;
    commonMistakes?: string | null;
  },
  state: TrainingState,
): MutationResult<{ exerciseId: string }> {
  const id = (input.id ?? "").trim();
  if (!id) return fail("Exercise not found.");
  const name = (input.name ?? "").trim();
  if (!name) return fail("Give the exercise a name.");
  if (name.length > 80) return fail("Exercise name is too long.");
  const muscleGroup = MUSCLE_GROUPS.find((muscle) => muscle === input.muscleGroup);
  if (!muscleGroup) return fail("Choose a muscle group.");
  const existing = state.exercises.find((exercise) => exercise.id === id);
  if (!existing) return fail("Exercise not found.");
  if (state.exercises.some((exercise) => exercise.id !== id && exercise.name.toLowerCase() === name.toLowerCase())) {
    return fail("An exercise with that name already exists.");
  }
  const next = cloneState(state);
  const exercise = next.exercises.find((item) => item.id === id);
  if (!exercise) return fail("Exercise not found.");
  Object.assign(exercise, {
    name,
    muscleGroup,
    secondaryMuscles: (input.secondaryMuscles ?? "").trim().slice(0, 200) || null,
    equipment: (input.equipment ?? "Other").slice(0, 40) || "Other",
    cues: (input.cues ?? "").trim().slice(0, 600),
    videoUrl: normalizeVideoUrl(input.videoUrl),
    tempo: (input.tempo ?? "").trim().slice(0, 40) || null,
    movementPattern: (input.movementPattern ?? "").trim().slice(0, 60) || null,
    stretchBias: (input.stretchBias ?? "").trim().slice(0, 60) || null,
    jointComfort: (input.jointComfort ?? "").trim().slice(0, 120) || null,
    commonMistakes: (input.commonMistakes ?? "").trim().slice(0, 600) || null,
    updatedAt: nowISO(),
  });
  return ok(next, { exerciseId: id });
}

export function updateExerciseVideo(exerciseId: string, videoUrl: string | null, state: TrainingState): MutationResult<{ videoUrl: string | null }> {
  if (!exerciseId) return fail("Exercise not found.");
  const existing = state.exercises.find((exercise) => exercise.id === exerciseId);
  if (!existing) return fail("Exercise not found.");
  const normalized = normalizeVideoUrl(videoUrl);
  const next = cloneState(state);
  const exercise = next.exercises.find((item) => item.id === exerciseId);
  if (!exercise) return fail("Exercise not found.");
  exercise.videoUrl = normalized;
  exercise.updatedAt = nowISO();
  return ok(next, { videoUrl: normalized });
}

/* ------------------------------------------------------------------ */
/* Split generation                                                     */
/* ------------------------------------------------------------------ */

const EQUIPMENT_ALLOW: Record<string, string[]> = {
  commercial: ["Barbell", "Dumbbell", "Cable", "Machine", "Bodyweight", "Other"],
  home: ["Barbell", "Dumbbell", "Cable", "Bodyweight", "Other"],
  bodyweight: ["Bodyweight", "Other", "Cable"],
};

function musclesForSession(kind: string): string[] {
  switch (kind) {
    case "upper":
      return ["Chest", "Back", "Shoulders", "Biceps", "Triceps"];
    case "lower":
      return ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"];
    case "push":
      return ["Chest", "Shoulders", "Triceps"];
    case "pull":
      return ["Back", "Biceps", "Shoulders"];
    case "legs":
      return ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"];
    default:
      return ["Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Biceps", "Triceps", "Calves", "Abs"];
  }
}

export function generateFocusProgram(
  input: {
    priorityMuscles: string[];
    trainingDays: number;
    sessionMinutes: number;
    equipment: string;
    focusBonusSets: number;
    expressMode?: boolean;
  },
  state: TrainingState,
): MutationResult<{ programId: string }> {
  const days = Math.max(2, Math.min(6, Math.round(Number(input.trainingDays) || 4)));
  const minutes = Number(input.sessionMinutes) || 60;
  const allowed = EQUIPMENT_ALLOW[input.equipment] ?? EQUIPMENT_ALLOW.commercial;
  const priority = new Set(input.priorityMuscles ?? []);
  const bonus = Math.max(0, Math.min(4, Number(input.focusBonusSets) || 2));
  const maxSets = minutes <= 30 ? 12 : minutes <= 45 ? 16 : minutes <= 60 ? 20 : minutes <= 75 ? 24 : 28;
  const next = cloneState(state);
  const stamp = nowISO();
  const program: ProgramRecord = {
    id: newId("program"),
    name: "Focus Split",
    tagline: `${days}-day · Priority: ${(input.priorityMuscles ?? []).join(", ") || "balanced"}`,
    description: "Auto-generated from your focus muscles, schedule, and equipment. Edit anytime.",
    daysPerWeek: days,
    isActive: false,
    isCustom: false,
    sortOrder: 10,
    createdAt: stamp,
    updatedAt: stamp,
    workouts: [],
  };
  next.programs.push(program);

  const kinds =
    days === 2
      ? ["full", "full"]
      : days === 3
        ? ["full", "full", "full"]
        : days === 4
          ? ["upper", "lower", "upper", "lower"]
          : days === 5
            ? ["push", "pull", "legs", "upper", "lower"]
            : ["push", "pull", "legs", "push", "pull", "legs"];
  const usedExerciseIds = new Set<string>();

  for (let dayIndex = 0; dayIndex < kinds.length; dayIndex++) {
    const kind = kinds[dayIndex];
    const muscles = musclesForSession(kind);
    const rows: WorkoutExerciseRecord[] = [];
    let setsUsed = 0;
    for (const muscle of muscles) {
      if (setsUsed >= maxSets) break;
      const exercise = state.exercises
        .filter(
          (item) =>
            item.muscleGroup === muscle &&
            allowed.includes(item.equipment) &&
            !usedExerciseIds.has(item.id),
        )
        .sort((a, b) => Number(a.isCustom) - Number(b.isCustom) || a.name.localeCompare(b.name))[0];
      if (!exercise) continue;
      usedExerciseIds.add(exercise.id);
      const isPriority = priority.has(muscle);
      const isCompound = /squat|deadlift|press|row|pull-up|chin/i.test(exercise.name);
      const baseSets = isCompound ? 3 : 2;
      const targetSets = Math.min(6, baseSets + (isPriority ? bonus : 0));
      if (setsUsed + targetSets > maxSets) {
        const remaining = maxSets - setsUsed;
        if (remaining < 2) continue;
      }
      const finalSets = setsUsed + targetSets > maxSets ? Math.max(1, maxSets - setsUsed) : targetSets;
      setsUsed += finalSets;
      rows.push({
        id: newId("we"),
        workoutId: "",
        exerciseId: exercise.id,
        order: rows.length,
        targetSets: finalSets,
        repsMin: isCompound ? 5 : 10,
        repsMax: isCompound ? 8 : 15,
        rpeMin: 8,
        rpeMax: 9,
        restSeconds: isCompound ? 150 : 90,
        notes: isPriority ? "Focus priority: place early, push close to target RPE." : "Standard progression.",
        warmup: defaultWarmupFor(exercise, rows.length === 0),
        updatedAt: stamp,
      });
    }
    const workoutName = `${kind.charAt(0).toUpperCase() + kind.slice(1)} ${Math.ceil((dayIndex + 1) / (kind === "full" ? 1 : 2))}`.replace(" 1", "");
    const workout: WorkoutRecord = {
      id: newId("workout"),
      programId: program.id,
      name: `${workoutName} (Focus)`,
      focus: `${muscles.join(" · ")}${priority.size ? ` · Priority: ${[...priority].join(", ")}` : ""}`,
      dayIndex,
      notes: `Auto-generated focus split. ${minutes} min cap, ${allowed.join("/")}.`,
      createdAt: stamp,
      updatedAt: stamp,
      exercises: rows.map((row) => ({ ...row, workoutId: "" })),
    };
    workout.exercises = workout.exercises.map((row) => ({ ...row, workoutId: workout.id }));
    program.workouts.push(workout);
  }
  return ok(next, { programId: program.id });
}

export function createCustomSplit(split: CustomSplit, state: TrainingState): MutationResult<{ programId: string }> {
  const sanitized = sanitizeSplit(split, split);
  const next = cloneState(state);
  const stamp = nowISO();
  const program: ProgramRecord = {
    id: newId("program"),
    name: sanitized.name,
    tagline: sanitized.tagline ?? `${sanitized.daysPerWeek}-day`,
    description:
      sanitized.description ??
      `${sanitized.generatedBy === "ai" ? "AI" : "Locally"} generated split.`,
    daysPerWeek: sanitized.daysPerWeek,
    isActive: false,
    isCustom: false,
    sortOrder: 12,
    createdAt: stamp,
    updatedAt: stamp,
    workouts: [],
  };
  next.programs.push(program);

  for (let dayIndex = 0; dayIndex < sanitized.days.length; dayIndex++) {
    const day: SplitDay = sanitized.days[dayIndex];
    const rows: WorkoutExerciseRecord[] = [];
    for (const exercise of day.exercises) {
      let record = next.exercises.find(
        (item) => item.name.toLowerCase() === exercise.name.toLowerCase(),
      );
      if (!record) {
        record = {
          id: newId("exercise"),
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
          secondaryMuscles: null,
          equipment: "Other",
          cues: exercise.notes ?? "",
          videoUrl: null,
          tempo: null,
          movementPattern: null,
          stretchBias: null,
          jointComfort: null,
          commonMistakes: null,
          isCustom: true,
          source: sanitized.generatedBy === "ai" ? "ai" : "user",
          createdAt: stamp,
          updatedAt: stamp,
        };
        next.exercises.push(record);
      }
      rows.push({
        id: newId("we"),
        workoutId: "",
        exerciseId: record.id,
        order: rows.length,
        targetSets: exercise.targetSets,
        repsMin: exercise.repsMin,
        repsMax: exercise.repsMax,
        rpeMin: exercise.rpeMin,
        rpeMax: exercise.rpeMax,
        restSeconds: exercise.restSeconds,
        notes: [exercise.notes ?? "", exercise.swaps?.length ? `Swaps: ${exercise.swaps.join(", ")}` : ""]
          .filter(Boolean)
          .join(" ")
          .slice(0, 500) || null,
        warmup: defaultWarmupFor(record, rows.length === 0),
        updatedAt: stamp,
      });
    }
    if (!rows.length) return fail(`Generated day "${day.name}" has no valid exercises.`);
    const workout: WorkoutRecord = {
      id: newId("workout"),
      programId: program.id,
      name: day.name,
      focus: day.focus,
      dayIndex,
      notes: day.notes ?? null,
      createdAt: stamp,
      updatedAt: stamp,
      exercises: rows.map((row) => ({ ...row, workoutId: "" })),
    };
    workout.exercises = workout.exercises.map((row) => ({ ...row, workoutId: workout.id }));
    program.workouts.push(workout);
  }
  return ok(next, { programId: program.id });
}

/* ------------------------------------------------------------------ */
/* Readiness                                                           */
/* ------------------------------------------------------------------ */

export function saveReadinessCheckIn(
  input: {
    sleepHours: number;
    sleepQuality: number;
    soreness: number;
    energy: number;
    stress: number;
    steps?: number | null;
    notes?: string | null;
  },
  state: TrainingState,
): MutationResult<{ id: string }> {
  const sleepHours = Number(input.sleepHours);
  const sleepQuality = Math.round(Number(input.sleepQuality));
  const soreness = Math.round(Number(input.soreness));
  const energy = Math.round(Number(input.energy));
  const stress = Math.round(Number(input.stress));
  const steps = input.steps == null ? null : Math.round(Number(input.steps));
  if (!Number.isFinite(sleepHours) || sleepHours < 0 || sleepHours > 14) return fail("Sleep hours must be 0–14.");
  if (sleepQuality < 1 || sleepQuality > 5) return fail("Sleep quality must be 1–5.");
  if (soreness < 1 || soreness > 5) return fail("Soreness must be 1–5.");
  if (energy < 1 || energy > 5) return fail("Energy must be 1–5.");
  if (stress < 1 || stress > 5) return fail("Stress must be 1–5.");
  if (steps != null && (steps < 0 || steps > 100000)) return fail("Steps out of range.");
  const next = cloneState(state);
  const stamp = nowISO();
  const entry: ReadinessRecord = {
    id: newId("readiness"),
    date: stamp,
    sleepHours,
    sleepQuality,
    soreness,
    energy,
    stress,
    steps,
    notes: (input.notes ?? "").trim().slice(0, 500) || null,
    createdAt: stamp,
    updatedAt: stamp,
  };
  next.readiness.unshift(entry);
  return ok(next, { id: entry.id });
}

export function exerciseLabel(state: TrainingState, exerciseId: string) {
  return exerciseName(state, exerciseId);
}

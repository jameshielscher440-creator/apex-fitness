import catalogJson from "./seed-catalog.json";
import type {
  ExerciseRecord,
  ProgramRecord,
  ReadinessRecord,
  SeedCatalog,
  SessionRecord,
  SetLogRecord,
  TrainingState,
  WorkoutRecord,
} from "./types";
import { idbGet, idbSet } from "@/lib/idb";
import {
  defaultWarmupFor,
  sanitizeWarmupConfig,
  type WarmupConfig,
} from "@/lib/warmup";
import { normalizeExerciseSource } from "./types";

export const TRAINING_STORAGE_KEY = "apex.training.v2";
export const TRAINING_IDB_KEY = "apex.training.v2";
export const TRAINING_EVENT = "apex:state-changed";

const CATALOG = catalogJson as unknown as SeedCatalog;

function nowISO() {
  return new Date().toISOString();
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createSeedState(): TrainingState {
  const stamp = nowISO();
  const exercises = clone(CATALOG.exercises).map((exercise) => ({
    ...exercise,
    source: "builtin" as const,
    isCustom: false,
    updatedAt: exercise.updatedAt ?? stamp,
  }));
  const programs = clone(CATALOG.programs).map((program) => ({
    ...program,
    updatedAt: program.updatedAt ?? stamp,
    workouts: program.workouts.map((workout) => ({
      ...workout,
      updatedAt: workout.updatedAt ?? stamp,
      exercises: workout.exercises.map((row) => ({ ...row })),
    })),
  }));
  if (!programs.some((program) => program.isActive) && programs[0]) {
    programs[0].isActive = true;
  }
  return normalizeTrainingStateWarmups({
    schemaVersion: 2,
    exercises,
    programs,
    sessions: [],
    readiness: [],
    deleted: {},
    updatedAt: stamp,
    revision: 0,
  });
}

/**
 * Fill in missing warm-up configs without bumping revisions or timestamps.
 * Existing configs are sanitized so old/partial payloads stay valid.
 */
export function normalizeTrainingStateWarmups(
  state: TrainingState,
  barWeightKg = 20,
): TrainingState {
  const exerciseById = new Map(
    state.exercises.map((exercise) => [exercise.id, exercise]),
  );
  let changed = false;
  const programs = state.programs.map((program) => {
    let programChanged = false;
    const workouts = program.workouts.map((workout) => {
      let workoutChanged = false;
      const orderedIds = [...workout.exercises]
        .sort((a, b) => a.order - b.order)
        .map((row) => row.id);
      const exercises = workout.exercises.map((row) => {
        const exercise = exerciseById.get(row.exerciseId);
        const fallback = defaultWarmupFor(
          exercise ?? { name: "Exercise", equipment: "Other" },
          orderedIds[0] === row.id,
          barWeightKg,
        );
        const warmup = sanitizeWarmupConfig(row.warmup, fallback);
        const updatedAt = row.updatedAt ?? workout.updatedAt ?? state.updatedAt;
        const same =
          row.warmup != null &&
          JSON.stringify(row.warmup) === JSON.stringify(warmup) &&
          row.updatedAt === updatedAt;
        if (same) return row;
        workoutChanged = true;
        changed = true;
        return { ...row, warmup, updatedAt };
      });
      if (!workoutChanged) return workout;
      programChanged = true;
      return { ...workout, exercises };
    });
    if (!programChanged) return program;
    return { ...program, workouts };
  });
  return changed ? { ...state, programs } : state;
}

function time(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function newest<T extends { updatedAt?: string; createdAt?: string }>(a: T, b: T): T {
  return time(a.updatedAt ?? a.createdAt) >= time(b.updatedAt ?? b.createdAt) ? a : b;
}

function filterDeleted<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  items: T[],
  deleted: Record<string, string>,
  entity: string,
): T[] {
  return items.filter((item) => {
    const stamp = deleted[`${entity}:${item.id}`];
    if (!stamp) return true;
    return time(item.updatedAt ?? item.createdAt) > time(stamp);
  });
}

function mergeById<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  local: T[],
  remote: T[],
): T[] {
  const map = new Map<string, T>();
  for (const item of local) map.set(item.id, item);
  for (const item of remote) {
    const existing = map.get(item.id);
    map.set(item.id, existing ? newest(existing, item) : item);
  }
  return Array.from(map.values());
}

function mergeWorkouts(local: WorkoutRecord[], remote: WorkoutRecord[]): WorkoutRecord[] {
  const map = new Map<string, WorkoutRecord>();
  for (const workout of local) map.set(workout.id, workout);
  for (const workout of remote) {
    const existing = map.get(workout.id);
    if (!existing) {
      map.set(workout.id, workout);
      continue;
    }
    const base = newest(existing, workout);
    const exercises = mergeById(existing.exercises, workout.exercises);
    map.set(workout.id, { ...base, exercises });
  }
  return Array.from(map.values());
}

function mergePrograms(local: ProgramRecord[], remote: ProgramRecord[]): ProgramRecord[] {
  const map = new Map<string, ProgramRecord>();
  for (const program of local) map.set(program.id, program);
  for (const program of remote) {
    const existing = map.get(program.id);
    if (!existing) {
      map.set(program.id, program);
      continue;
    }
    const base = newest(existing, program);
    const workouts = mergeWorkouts(existing.workouts, program.workouts);
    map.set(program.id, { ...base, workouts });
  }
  return Array.from(map.values());
}

function mergeSessions(local: SessionRecord[], remote: SessionRecord[]): SessionRecord[] {
  const map = new Map<string, SessionRecord>();
  for (const session of local) map.set(session.id, session);
  for (const session of remote) {
    const existing = map.get(session.id);
    if (!existing) {
      map.set(session.id, session);
      continue;
    }
    const base = newest(existing, session);
    const setLogs = mergeById<SetLogRecord>(existing.setLogs, session.setLogs);
    const swaps = { ...(existing.swaps ?? {}), ...(session.swaps ?? {}) };
    const warmupOverrides = {
      ...(existing.warmupOverrides ?? {}),
      ...(session.warmupOverrides ?? {}),
    };
    const exerciseNotes = {
      ...(existing.exerciseNotes ?? {}),
      ...(session.exerciseNotes ?? {}),
    };
    map.set(session.id, {
      ...base,
      setLogs,
      swaps: Object.keys(swaps).length ? swaps : undefined,
      warmupOverrides: Object.keys(warmupOverrides).length
        ? warmupOverrides
        : undefined,
      exerciseNotes: Object.keys(exerciseNotes).length ? exerciseNotes : undefined,
    });
  }
  return Array.from(map.values());
}

function mergeTombstones(a: Record<string, string>, b: Record<string, string>) {
  const merged = { ...a };
  for (const [key, value] of Object.entries(b ?? {})) {
    if (!merged[key] || time(value) > time(merged[key])) merged[key] = value;
  }
  return merged;
}

function normalizeActive(programs: ProgramRecord[]): ProgramRecord[] {
  const active = programs.filter((program) => program.isActive && !program.isCustom);
  if (active.length <= 1) return programs;
  const winner = active.reduce((a, b) => (time(a.updatedAt) >= time(b.updatedAt) ? a : b));
  return programs.map((program) => ({
    ...program,
    isActive: program.id === winner.id,
  }));
}

export function mergeTrainingStates(local: TrainingState, remote: TrainingState): TrainingState {
  const deleted = mergeTombstones(local.deleted, remote.deleted);
  // A reset-to-zero state is authoritative: it must not merge stale data back in.
  const localReset = Boolean(local.hasResetToZero) && time(local.updatedAt) >= time(remote.updatedAt);
  const remoteReset = Boolean(remote.hasResetToZero) && time(remote.updatedAt) > time(local.updatedAt);
  if (remoteReset) {
    return normalizeTrainingStateWarmups({ ...remote, hasResetToZero: true });
  }
  if (localReset) {
    return normalizeTrainingStateWarmups({ ...local, hasResetToZero: true });
  }
  const exercises = filterDeleted(
    mergeById<ExerciseRecord>(local.exercises, remote.exercises),
    deleted,
    "exercise",
  ).map(normalizeExerciseSource);
  const programs = filterDeleted(
    mergePrograms(local.programs, remote.programs).map((program) => ({
      ...program,
      workouts: filterDeleted(program.workouts, deleted, "workout"),
    })),
    deleted,
    "program",
  );
  const sessions = filterDeleted(
    mergeSessions(local.sessions, remote.sessions).map((session) => ({
      ...session,
      setLogs: filterDeleted(session.setLogs, deleted, "set"),
    })),
    deleted,
    "session",
  );
  const readiness = filterDeleted(
    mergeById<ReadinessRecord>(local.readiness, remote.readiness),
    deleted,
    "readiness",
  );
  return normalizeTrainingStateWarmups({
    schemaVersion: 2,
    exercises,
    programs: normalizeActive(programs),
    sessions,
    readiness,
    deleted,
    updatedAt: time(local.updatedAt) >= time(remote.updatedAt) ? local.updatedAt : remote.updatedAt,
    revision: Math.max(local.revision ?? 0, remote.revision ?? 0),
    hasResetToZero: Boolean(local.hasResetToZero || remote.hasResetToZero),
  });
}

/** Always restore shipped built-in exercises (source 'builtin'); never overwrite user edits. */
export function restoreBuiltinExercises(state: TrainingState): TrainingState {
  const seed = createSeedState();
  const have = new Set(state.exercises.map((exercise) => exercise.id));
  const extra = seed.exercises
    .filter((exercise) => !have.has(exercise.id))
    .map((exercise) => ({ ...exercise, source: "builtin" as const, isCustom: false }));
  if (!extra.length) return state;
  return { ...state, exercises: [...state.exercises, ...extra] };
}

/** Add new built-ins from the shipped catalog without overwriting user edits. */
export function mergeSeedCatalog(state: TrainingState): TrainingState {
  const withBuiltins = restoreBuiltinExercises(state);
  const seed = createSeedState();
  const deleted = withBuiltins.deleted ?? {};
  // Built-ins are always restored; only re-seed sample programs before any reset.
  if (withBuiltins.hasResetToZero) return withBuiltins;
  const existingExercises = new Set(withBuiltins.exercises.map((exercise) => exercise.id));
  const newExercises = seed.exercises.filter(
    (exercise) => !existingExercises.has(exercise.id) && !deleted[`exercise:${exercise.id}`],
  );
  const existingPrograms = new Set(withBuiltins.programs.map((program) => program.id));
  const newPrograms = seed.programs
    .filter((program) => !existingPrograms.has(program.id) && !deleted[`program:${program.id}`])
    .map((program) => ({
      ...program,
      isActive: false,
      workouts: program.workouts.filter((workout) => !deleted[`workout:${workout.id}`]),
    }));
  if (!newExercises.length && !newPrograms.length) return withBuiltins;
  let programs = [...withBuiltins.programs, ...newPrograms];
  if (!programs.some((program) => program.isActive && !program.isCustom)) {
    const fallback = programs.find((program) => !program.isCustom);
    if (fallback) {
      programs = programs.map((program) => ({
        ...program,
        isActive: program.id === fallback.id,
      }));
    }
  }
  return normalizeTrainingStateWarmups({
    ...withBuiltins,
    exercises: [...withBuiltins.exercises, ...newExercises],
    programs,
  });
}

export function readTrainingStateLocal(): TrainingState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TRAINING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TrainingState;
    if (!parsed || parsed.schemaVersion !== 2 || !Array.isArray(parsed.exercises)) return null;
    return normalizeTrainingStateWarmups({ ...parsed, exercises: parsed.exercises.map(normalizeExerciseSource) });
  } catch {
    return null;
  }
}

export async function loadTrainingState(): Promise<TrainingState | null> {
  const local = readTrainingStateLocal();
  const cached = await idbGet<TrainingState>(TRAINING_IDB_KEY);
  const chosen =
    local && cached
      ? time(cached.updatedAt) > time(local.updatedAt)
        ? cached
        : local
      : local ?? cached;
  return chosen ? normalizeTrainingStateWarmups({ ...chosen, exercises: chosen.exercises.map(normalizeExerciseSource) }) : null;
}

export function persistTrainingState(state: TrainingState, source: "local" | "remote" = "local") {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // IndexedDB remains the primary cache when localStorage is full.
  }
  idbSet(TRAINING_IDB_KEY, state).catch(() => {});
  window.dispatchEvent(
    new CustomEvent(TRAINING_EVENT, { detail: { key: "training", source } }),
  );
}

/** Convert the legacy Prisma export (or JSON backup) into the new store shape. */
export function normalizeTrainingBackup(backup: unknown): TrainingState | null {
  if (!backup || typeof backup !== "object") return null;
  const payload = backup as Record<string, unknown>;
  if (!Array.isArray(payload.exercises) || !Array.isArray(payload.programs)) return null;
  const stamp = nowISO();
  const exercises: ExerciseRecord[] = (payload.exercises as Array<Record<string, unknown>>).map(
    (exercise) => ({
      id: String(exercise.id),
      name: String(exercise.name ?? "Exercise"),
      muscleGroup: String(exercise.muscleGroup ?? "Chest"),
      secondaryMuscles: (exercise.secondaryMuscles as string | null) ?? null,
      equipment: String(exercise.equipment ?? "Other"),
      cues: String(exercise.cues ?? ""),
      videoUrl: (exercise.videoUrl as string | null) ?? null,
      tempo: (exercise.tempo as string | null) ?? null,
      movementPattern: (exercise.movementPattern as string | null) ?? null,
      stretchBias: (exercise.stretchBias as string | null) ?? null,
      jointComfort: (exercise.jointComfort as string | null) ?? null,
      commonMistakes: (exercise.commonMistakes as string | null) ?? null,
      isCustom: Boolean(exercise.isCustom),
      createdAt: String(exercise.createdAt ?? stamp),
      updatedAt: String(exercise.updatedAt ?? exercise.createdAt ?? stamp),
    }),
  );
  const programs: ProgramRecord[] = (payload.programs as Array<Record<string, unknown>>).map(
    (program) => {
      const programUpdated = String(program.updatedAt ?? program.createdAt ?? stamp);
      return {
        id: String(program.id),
        name: String(program.name ?? "Program"),
        tagline: String(program.tagline ?? ""),
        description: String(program.description ?? ""),
        daysPerWeek: Number(program.daysPerWeek ?? 0),
        isActive: Boolean(program.isActive),
        isCustom: Boolean(program.isCustom),
        sortOrder: Number(program.sortOrder ?? 99),
        createdAt: String(program.createdAt ?? stamp),
        updatedAt: programUpdated,
        workouts: ((program.workouts as Array<Record<string, unknown>>) ?? []).map((workout) => ({
          id: String(workout.id),
          programId: String(program.id),
          name: String(workout.name ?? "Workout"),
          focus: String(workout.focus ?? ""),
          dayIndex: Number(workout.dayIndex ?? 0),
          notes: (workout.notes as string | null) ?? null,
          createdAt: String(workout.createdAt ?? stamp),
          updatedAt: String(workout.updatedAt ?? workout.createdAt ?? programUpdated),
          exercises: ((workout.exercises as Array<Record<string, unknown>>) ?? []).map((row) => {
            const exerciseId = String(row.exerciseId);
            const exercise = exercises.find((item) => item.id === exerciseId);
            const fallback = defaultWarmupFor(
              exercise ?? { name: "Exercise", equipment: "Other" },
              Number(row.order ?? 0) === 0,
            );
            return {
              id: String(row.id),
              workoutId: String(workout.id),
              exerciseId,
              order: Number(row.order ?? 0),
              targetSets: Number(row.targetSets ?? 3),
              repsMin: Number(row.repsMin ?? 8),
              repsMax: Number(row.repsMax ?? 12),
              rpeMin: Number(row.rpeMin ?? 8),
              rpeMax: Number(row.rpeMax ?? 9),
              restSeconds: Number(row.restSeconds ?? 90),
              notes: (row.notes as string | null) ?? null,
              warmup: sanitizeWarmupConfig(row.warmup, fallback),
              updatedAt: String(
                row.updatedAt ?? workout.updatedAt ?? workout.createdAt ?? stamp,
              ),
            };
          }),
        })),
      };
    },
  );
  const sessions: SessionRecord[] = ((payload.sessions as Array<Record<string, unknown>>) ?? []).map(
    (session) => ({
      id: String(session.id),
      workoutId: (session.workoutId as string | null) ?? null,
      name: String(session.name ?? "Session"),
      focus: (session.focus as string | null) ?? null,
      startedAt: String(session.startedAt ?? stamp),
      completedAt: session.completedAt ? String(session.completedAt) : null,
      durationSeconds: session.durationSeconds == null ? null : Number(session.durationSeconds),
      notes: (session.notes as string | null) ?? null,
      createdAt: String(session.createdAt ?? session.startedAt ?? stamp),
      updatedAt: String(session.updatedAt ?? session.completedAt ?? session.startedAt ?? stamp),
      swaps:
        session.swaps && typeof session.swaps === "object"
          ? Object.fromEntries(
              Object.entries(session.swaps as Record<string, unknown>).map(
                ([key, value]) => [key, String(value)],
              ),
            )
          : undefined,
      exerciseNotes:
        session.exerciseNotes && typeof session.exerciseNotes === "object"
          ? Object.fromEntries(
              Object.entries(session.exerciseNotes as Record<string, unknown>).map(
                ([key, value]) => [key, String(value)],
              ),
            )
          : undefined,
      setLogs: ((session.setLogs as Array<Record<string, unknown>>) ?? []).map((log) => ({
        id: String(log.id),
        sessionId: String(session.id),
        exerciseId: String(log.exerciseId),
        setNumber: Number(log.setNumber ?? 1),
        weight: Number(log.weight ?? 0),
        reps: Number(log.reps ?? 0),
        rpe: log.rpe == null ? null : Number(log.rpe),
        rir: log.rir == null ? null : Number(log.rir),
        tags: Array.isArray(log.tags)
          ? (log.tags
              .map((tag) => String(tag))
              .filter((tag) => ["F", "P", "MYO", "SS"].includes(tag)) as SetLogRecord["tags"])
          : [],
        side:
          log.side === "left" || log.side === "right" || log.side === "both"
            ? (log.side as SetLogRecord["side"])
            : null,
        isWarmup: Boolean(log.isWarmup),
        isPr: Boolean(log.isPr),
        warmupIndex: log.warmupIndex == null ? null : Number(log.warmupIndex),
        completedAt: String(log.completedAt ?? stamp),
        updatedAt: String(log.completedAt ?? stamp),
      })),
    }),
  );
  const readiness: ReadinessRecord[] = ((payload.readiness as Array<Record<string, unknown>>) ?? []).map(
    (entry) => ({
      id: String(entry.id),
      date: String(entry.date ?? stamp),
      sleepHours: Number(entry.sleepHours ?? 0),
      sleepQuality: Number(entry.sleepQuality ?? 3),
      soreness: Number(entry.soreness ?? 3),
      energy: Number(entry.energy ?? 3),
      stress: Number(entry.stress ?? 3),
      steps: entry.steps == null ? null : Number(entry.steps),
      notes: (entry.notes as string | null) ?? null,
      createdAt: String(entry.createdAt ?? stamp),
      updatedAt: String(entry.createdAt ?? stamp),
    }),
  );
  return {
    schemaVersion: 2,
    exercises,
    programs: normalizeActive(programs),
    sessions,
    readiness,
    deleted: {},
    updatedAt: String(payload.exportedAt ?? stamp),
    revision: 1,
  };
}

export function bumpState(state: TrainingState): TrainingState {
  return {
    ...state,
    updatedAt: nowISO(),
    revision: (state.revision ?? 0) + 1,
  };
}

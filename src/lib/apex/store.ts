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
  return {
    schemaVersion: 2,
    exercises,
    programs,
    sessions: [],
    readiness: [],
    deleted: {},
    updatedAt: stamp,
    revision: 0,
  };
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
    map.set(session.id, { ...base, setLogs });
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
  const exercises = filterDeleted(
    mergeById<ExerciseRecord>(local.exercises, remote.exercises),
    deleted,
    "exercise",
  );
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
  return {
    schemaVersion: 2,
    exercises,
    programs: normalizeActive(programs),
    sessions,
    readiness,
    deleted,
    updatedAt: time(local.updatedAt) >= time(remote.updatedAt) ? local.updatedAt : remote.updatedAt,
    revision: Math.max(local.revision ?? 0, remote.revision ?? 0),
  };
}

/** Add new built-ins from the shipped catalog without overwriting user edits. */
export function mergeSeedCatalog(state: TrainingState): TrainingState {
  const seed = createSeedState();
  const deleted = state.deleted ?? {};
  const existingExercises = new Set(state.exercises.map((exercise) => exercise.id));
  const newExercises = seed.exercises.filter(
    (exercise) => !existingExercises.has(exercise.id) && !deleted[`exercise:${exercise.id}`],
  );
  const existingPrograms = new Set(state.programs.map((program) => program.id));
  const newPrograms = seed.programs
    .filter((program) => !existingPrograms.has(program.id) && !deleted[`program:${program.id}`])
    .map((program) => ({
      ...program,
      isActive: false,
      workouts: program.workouts.filter((workout) => !deleted[`workout:${workout.id}`]),
    }));
  if (!newExercises.length && !newPrograms.length) return state;
  let programs = [...state.programs, ...newPrograms];
  if (!programs.some((program) => program.isActive && !program.isCustom)) {
    const fallback = programs.find((program) => !program.isCustom);
    if (fallback) {
      programs = programs.map((program) => ({
        ...program,
        isActive: program.id === fallback.id,
      }));
    }
  }
  return {
    ...state,
    exercises: [...state.exercises, ...newExercises],
    programs,
  };
}

export function readTrainingStateLocal(): TrainingState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TRAINING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TrainingState;
    if (!parsed || parsed.schemaVersion !== 2 || !Array.isArray(parsed.exercises)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function loadTrainingState(): Promise<TrainingState | null> {
  const local = readTrainingStateLocal();
  const cached = await idbGet<TrainingState>(TRAINING_IDB_KEY);
  if (local && cached) {
    return time(cached.updatedAt) > time(local.updatedAt) ? cached : local;
  }
  return local ?? cached;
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
          exercises: ((workout.exercises as Array<Record<string, unknown>>) ?? []).map((row) => ({
            id: String(row.id),
            workoutId: String(workout.id),
            exerciseId: String(row.exerciseId),
            order: Number(row.order ?? 0),
            targetSets: Number(row.targetSets ?? 3),
            repsMin: Number(row.repsMin ?? 8),
            repsMax: Number(row.repsMax ?? 12),
            rpeMin: Number(row.rpeMin ?? 8),
            rpeMax: Number(row.rpeMax ?? 9),
            restSeconds: Number(row.restSeconds ?? 90),
            notes: (row.notes as string | null) ?? null,
          })),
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
      setLogs: ((session.setLogs as Array<Record<string, unknown>>) ?? []).map((log) => ({
        id: String(log.id),
        sessionId: String(session.id),
        exerciseId: String(log.exerciseId),
        setNumber: Number(log.setNumber ?? 1),
        weight: Number(log.weight ?? 0),
        reps: Number(log.reps ?? 0),
        rpe: log.rpe == null ? null : Number(log.rpe),
        isWarmup: Boolean(log.isWarmup),
        isPr: Boolean(log.isPr),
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

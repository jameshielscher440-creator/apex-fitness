import type { CustomSplit } from "@/lib/split-generator";
import type { WarmupConfig } from "@/lib/warmup";
import type { SetSide, SetTag } from "@/lib/types";

/** Where an exercise came from. Built-ins are protected; only `user` may be deleted. */
export type ExerciseSource = "builtin" | "ai" | "user";

export interface ExerciseRecord {
  id: string;
  name: string;
  muscleGroup: string;
  secondaryMuscles: string | null;
  equipment: string;
  cues: string;
  videoUrl: string | null;
  tempo: string | null;
  movementPattern: string | null;
  stretchBias: string | null;
  jointComfort: string | null;
  commonMistakes: string | null;
  isCustom: boolean;
  /** Origin: shipped built-in, AI-generated, or manually user-created. */
  source?: ExerciseSource;
  createdAt: string;
  updatedAt?: string;
}

/** Normalize legacy records: missing source => builtin (not custom) / user (custom). */
export function normalizeExerciseSource(exercise: ExerciseRecord): ExerciseRecord {
  if (exercise.source === "builtin" || exercise.source === "ai" || exercise.source === "user") {
    return { ...exercise, isCustom: exercise.source !== "builtin" };
  }
  const source: ExerciseSource = exercise.isCustom ? "user" : "builtin";
  return { ...exercise, source, isCustom: exercise.isCustom ? true : source !== "builtin" };
}

export interface WorkoutExerciseRecord {
  id: string;
  workoutId: string;
  exerciseId: string;
  order: number;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  rpeMin: number;
  rpeMax: number;
  restSeconds: number;
  notes: string | null;
  warmup?: WarmupConfig;
  updatedAt?: string;
}

export interface WorkoutRecord {
  id: string;
  programId: string;
  name: string;
  focus: string;
  dayIndex: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  exercises: WorkoutExerciseRecord[];
}

export interface ProgramRecord {
  id: string;
  name: string;
  tagline: string;
  description: string;
  daysPerWeek: number;
  isActive: boolean;
  isCustom: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  workouts: WorkoutRecord[];
}

export interface SetLogRecord {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
  /** Reps in reserve. Stored separately so 5 and 6+ remain displayable. */
  rir?: number | null;
  tags?: SetTag[];
  side?: SetSide | null;
  isWarmup: boolean;
  isPr: boolean;
  /** 1-based warm-up row index. Working sets leave this null. */
  warmupIndex?: number | null;
  completedAt: string;
  updatedAt?: string;
}

export interface SessionRecord {
  id: string;
  workoutId: string | null;
  name: string;
  focus: string | null;
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  setLogs: SetLogRecord[];
  /** Session-scoped exercise swaps: workoutExerciseId -> exerciseId. */
  swaps?: Record<string, string>;
  /** Session-scoped warm-up overrides for swapped exercises. */
  warmupOverrides?: Record<string, WarmupConfig>;
  /** Session-scoped notes keyed by workoutExerciseId. */
  exerciseNotes?: Record<string, string>;
}

export interface ReadinessRecord {
  id: string;
  date: string;
  sleepHours: number;
  sleepQuality: number;
  soreness: number;
  energy: number;
  stress: number;
  steps: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** Tombstone keys are `entity:id` (e.g. `workout:abc`). */
export type Tombstones = Record<string, string>;

export interface TrainingState {
  schemaVersion: 2;
  exercises: ExerciseRecord[];
  programs: ProgramRecord[];
  sessions: SessionRecord[];
  readiness: ReadinessRecord[];
  deleted: Tombstones;
  updatedAt: string;
  revision: number;
  /** Set once the user resets/wipes to zero; blocks re-seeding sample data. */
  hasResetToZero?: boolean;
}

export interface SeedCatalog {
  version: number;
  generatedAt: string;
  exercises: ExerciseRecord[];
  programs: ProgramRecord[];
}

export interface CreateWorkoutInput {
  name: string;
  focus: string;
  notes: string;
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
  }>;
}

export interface SaveWorkoutInput {
  name: string;
  focus: string;
  notes: string;
  rows: Array<{
    id: string | null;
    exerciseId: string;
    targetSets: number;
    repsMin: number;
    repsMax: number;
    rpeMin: number;
    rpeMax: number;
    restSeconds: number;
    notes: string;
    warmup: WarmupConfig;
  }>;
}

export interface MutationResult<T = unknown> {
  ok: boolean;
  error?: string;
  state?: TrainingState;
  value?: T;
}

export type SplitInput = CustomSplit;

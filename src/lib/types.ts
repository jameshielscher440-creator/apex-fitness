import type { MuscleGroup } from "./constants";
import type { WarmupConfig } from "./warmup";

export interface SessionSummary {
  id: string;
  name: string;
  focus: string | null;
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number | null;
  tonnage: number;
  workingSets: number;
  totalSets: number;
  prCount: number;
}

export interface VolumeWeek {
  key: string;
  startISO: string;
  label: string;
  rangeLabel: string;
  shortLabel: string;
  isCurrent: boolean;
  counts: Record<MuscleGroup, number>;
  /** Hard sets where the muscle is a secondary mover (not counted in `counts`). */
  indirectCounts: Record<MuscleGroup, number>;
  totalSets: number;
  tonnage: number;
  sessions: number;
  prs: number;
}

export interface PreviousSet {
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
}

export interface PreviousPerformance {
  sessionId: string;
  completedAt: string;
  sets: PreviousSet[];
  warmupSets: PreviousSet[];
  volume: number;
  bestE1rm: number;
  topWeight: number;
}

export type SetTag = "F" | "P" | "MYO" | "SS";
export type SetSide = "both" | "left" | "right";

export interface ActiveSetLog {
  id: string;
  exerciseId: string;
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
  rir?: number | null;
  tags?: SetTag[];
  side?: SetSide | null;
  isWarmup: boolean;
  isPr: boolean;
  warmupIndex?: number | null;
  completedAt: string;
}

export interface ActiveExerciseData {
  workoutExerciseId: string;
  exerciseId: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  cues: string;
  videoUrl: string | null;
  tempo: string | null;
  movementPattern: string | null;
  stretchBias: string | null;
  jointComfort: string | null;
  commonMistakes: string | null;
  coachNotes: string | null;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  rpeMin: number;
  rpeMax: number;
  restSeconds: number;
  order: number;
  warmup: WarmupConfig;
  logs: ActiveSetLog[];
  previous: PreviousPerformance | null;
  sessionNote?: string | null;
}

export interface ActiveSessionData {
  id: string;
  workoutId: string | null;
  name: string;
  focus: string | null;
  startedAt: string;
  exercises: ActiveExerciseData[];
}

export type LogSetResult =
  | {
      ok: true;
      log: ActiveSetLog;
      isPr: boolean;
      e1rm: number;
      previousBest: number;
      volume: number;
      previousVolume: number;
    }
  | { ok: false; error: string };

export interface ExerciseProgressPoint {
  sessionId: string;
  date: string;
  label: string;
  e1rm: number;
  topWeight: number;
  volume: number;
  topReps: number;
  sets: number;
  prs: number;
}

export interface ExerciseProgressData {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  points: ExerciseProgressPoint[];
  allTimePr: number;
  latestE1rm: number;
  latestTopWeight: number;
  changePct: number | null;
  totalSessions: number;
}

export interface WorkoutExerciseSummary {
  workoutExerciseId: string;
  exerciseId: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  rpeMin: number;
  rpeMax: number;
  restSeconds: number;
  notes: string | null;
}

export interface WorkoutSummary {
  id: string;
  name: string;
  focus: string;
  dayIndex: number;
  notes: string | null;
  estimatedMinutes: number;
  totalSets: number;
  exercises: WorkoutExerciseSummary[];
  lastPerformedAt: string | null;
}

export interface ProgramSummary {
  id: string;
  name: string;
  tagline: string;
  description: string;
  daysPerWeek: number;
  isActive: boolean;
  isCustom: boolean;
  workouts: WorkoutSummary[];
  totalExercises: number;
  weeklySets: number;
}

export interface DashboardData {
  nowISO: string;
  activeProgram: ProgramSummary | null;
  nextWorkout: WorkoutSummary | null;
  activeSession: { id: string; name: string; startedAt: string } | null;
  weekStats: {
    sessions: number;
    workingSets: number;
    tonnage: number;
    prs: number;
  };
  allTime: { sessions: number; prs: number };
  recentSessions: SessionSummary[];
  volumeWeek: VolumeWeek;
  /** False when the server/Prisma database query failed and empty fallback data is used. */
  databaseAvailable?: boolean;
}

export interface ExerciseOption {
  id: string;
  name: string;
  muscleGroup: string;
  secondaryMuscles: string | null;
  equipment: string;
  cues: string;
  /** Optional YouTube URL; rendered as an inline embed, never a new window. */
  videoUrl: string | null;
  tempo: string | null;
  movementPattern: string | null;
  stretchBias: string | null;
  jointComfort: string | null;
  commonMistakes: string | null;
  isCustom: boolean;
  /** Origin: shipped built-in, AI-generated, or manually user-created. */
  source?: "builtin" | "ai" | "user";
  lastPerformedAt: string | null;
  bestE1rm: number;
  lastWeight: number | null;
  lastReps: number | null;
  timesLogged: number;
}

export interface WorkoutEditorRow {
  id: string | null;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  equipment: string;
  cues: string;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  rpeMin: number;
  rpeMax: number;
  restSeconds: number;
  notes: string;
  warmup: WarmupConfig;
}

export interface WorkoutEditorData {
  workout: {
    id: string;
    name: string;
    focus: string;
    notes: string;
    programId: string;
    programName: string;
    isProgramCustom: boolean;
  };
  rows: WorkoutEditorRow[];
  exercises: ExerciseOption[];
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

export interface HistoryDetailSet {
  id: string;
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
  isWarmup: boolean;
  isPr: boolean;
}

export interface HistoryDetailGroup {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  cues: string;
  target: string | null;
  sets: HistoryDetailSet[];
  volume: number;
  bestE1rm: number;
}

export interface HistoryDetail {
  id: string;
  name: string;
  focus: string | null;
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number | null;
  notes: string | null;
  tonnage: number;
  workingSets: number;
  totalSets: number;
  prCount: number;
  bestE1rm: number;
  groups: HistoryDetailGroup[];
}

export interface LibraryExercise extends ExerciseOption {}

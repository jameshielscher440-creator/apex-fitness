import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/constants";
import {
  defaultWarmupFor,
  sanitizeWarmupConfig,
  type WarmupConfig,
} from "@/lib/warmup";
import {
  dateKey,
  epley1RM,
  estimateWorkoutMinutes,
  formatDateShort,
  formatWeekRange,
  getWeekStart,
  keyToLocalDate,
} from "@/lib/utils";
import type {
  ActiveExerciseData,
  ActiveSessionData,
  ActiveSetLog,
  DashboardData,
  ExerciseOption,
  ExerciseProgressData,
  ExerciseProgressPoint,
  HistoryDetail,
  HistoryDetailGroup,
  LibraryExercise,
  PreviousPerformance,
  ProgramSummary,
  SessionSummary,
  VolumeWeek,
  WorkoutEditorData,
  WorkoutSummary,
} from "@/lib/types";
import type {
  ExerciseRecord,
  ProgramRecord,
  ReadinessRecord,
  SessionRecord,
  SetLogRecord,
  TrainingState,
  WorkoutRecord,
} from "./types";

function emptyCounts(): Record<MuscleGroup, number> {
  return Object.fromEntries(MUSCLE_GROUPS.map((m) => [m, 0])) as Record<MuscleGroup, number>;
}

function mapSecondaryMuscle(label: string): MuscleGroup | null {
  const l = label.toLowerCase().trim();
  if (!l || l === "none") return null;
  if (l.includes("chest") || l.includes("pec")) return "Chest";
  if (l.includes("back") || l.includes("lat")) return "Back";
  if (l.includes("delt") || l.includes("shoulder")) return "Shoulders";
  if (l.includes("bicep")) return "Biceps";
  if (l.includes("tricep")) return "Triceps";
  if (l.includes("quad")) return "Quads";
  if (l.includes("ham")) return "Hamstrings";
  if (l.includes("calf") || l.includes("calves")) return "Calves";
  if (l.includes("abs") || l.includes("core")) return "Abs";
  return null;
}

function parseSecondaryMuscles(value: string | null, primary: MuscleGroup): MuscleGroup[] {
  if (!value) return [];
  const out = new Set<MuscleGroup>();
  for (const part of value.split(",")) {
    const muscle = mapSecondaryMuscle(part);
    if (muscle && muscle !== primary) out.add(muscle);
  }
  return [...out];
}

function addDaysLocal(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function time(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function completedSessions(state: TrainingState): SessionRecord[] {
  return state.sessions
    .filter((session) => session.completedAt)
    .sort((a, b) => time(b.completedAt) - time(a.completedAt));
}

function summarizeSession(session: SessionRecord): SessionSummary {
  const working = session.setLogs.filter((set) => !set.isWarmup);
  return {
    id: session.id,
    name: session.name,
    focus: session.focus,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSeconds: session.durationSeconds,
    tonnage: Math.round(working.reduce((sum, set) => sum + set.weight * set.reps, 0)),
    workingSets: working.length,
    totalSets: session.setLogs.length,
    prCount: session.setLogs.filter((set) => set.isPr).length,
  };
}

function lastPerformedMap(state: TrainingState): Map<string, string> {
  const map = new Map<string, string>();
  for (const session of completedSessions(state)) {
    if (session.workoutId && session.completedAt && !map.has(session.workoutId)) {
      map.set(session.workoutId, session.completedAt);
    }
  }
  return map;
}

function mapWorkout(
  workout: WorkoutRecord,
  exerciseById: Map<string, ExerciseRecord>,
  lastPerformedAt: string | null = null,
): WorkoutSummary {
  const exercises = workout.exercises.map((row) => {
    const exercise = exerciseById.get(row.exerciseId);
    return {
      workoutExerciseId: row.id,
      exerciseId: row.exerciseId,
      name: exercise?.name ?? "Exercise",
      muscleGroup: exercise?.muscleGroup ?? "Chest",
      equipment: exercise?.equipment ?? "Other",
      targetSets: row.targetSets,
      repsMin: row.repsMin,
      repsMax: row.repsMax,
      rpeMin: row.rpeMin,
      rpeMax: row.rpeMax,
      restSeconds: row.restSeconds,
      notes: row.notes,
    };
  });
  return {
    id: workout.id,
    name: workout.name,
    focus: workout.focus,
    dayIndex: workout.dayIndex,
    notes: workout.notes,
    estimatedMinutes: estimateWorkoutMinutes(exercises),
    totalSets: exercises.reduce((sum, exercise) => sum + exercise.targetSets, 0),
    exercises,
    lastPerformedAt,
  };
}

function mapProgram(
  state: TrainingState,
  program: ProgramRecord,
  lastMap?: Map<string, string>,
): ProgramSummary {
  const exerciseById = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));
  const workouts = [...program.workouts]
    .sort((a, b) => a.dayIndex - b.dayIndex)
    .map((workout) => mapWorkout(workout, exerciseById, lastMap?.get(workout.id) ?? null));
  return {
    id: program.id,
    name: program.name,
    tagline: program.tagline,
    description: program.description,
    daysPerWeek: program.daysPerWeek,
    isActive: program.isActive,
    isCustom: program.isCustom,
    workouts,
    totalExercises: workouts.reduce((sum, workout) => sum + workout.exercises.length, 0),
    weeklySets: workouts.reduce((sum, workout) => sum + workout.totalSets, 0),
  };
}

export function getVolumeWeeksFromState(state: TrainingState, weeksBack = 6): VolumeWeek[] {
  const currentStart = getWeekStart(new Date());
  const oldestStart = addDaysLocal(currentStart, -7 * (weeksBack - 1));
  const exerciseById = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));

  const logs: Array<{ log: SetLogRecord; session: SessionRecord }> = [];
  for (const session of state.sessions) {
    if (!session.completedAt || time(session.completedAt) < oldestStart.getTime()) continue;
    for (const log of session.setLogs) {
      if (!log.isWarmup) logs.push({ log, session });
    }
  }

  const weeks = new Map<string, VolumeWeek>();
  for (let i = weeksBack - 1; i >= 0; i--) {
    const start = addDaysLocal(currentStart, -7 * i);
    const key = dateKey(start);
    const isCurrent = i === 0;
    weeks.set(key, {
      key,
      startISO: start.toISOString(),
      label: isCurrent ? "This week" : `Week of ${formatDateShort(start)}`,
      rangeLabel: formatWeekRange(start),
      shortLabel: isCurrent ? "Now" : formatDateShort(start),
      isCurrent,
      counts: emptyCounts(),
      indirectCounts: emptyCounts(),
      totalSets: 0,
      tonnage: 0,
      sessions: 0,
      prs: 0,
    });
  }

  const sessionIdsByWeek = new Map<string, Set<string>>();
  for (const { log, session } of logs) {
    const week = weeks.get(dateKey(getWeekStart(new Date(session.completedAt as string))));
    if (!week) continue;
    const exercise = exerciseById.get(log.exerciseId);
    const muscle = MUSCLE_GROUPS.find((m) => m === exercise?.muscleGroup) as MuscleGroup | undefined;
    if (muscle) {
      week.counts[muscle] += 1;
      for (const secondary of parseSecondaryMuscles(exercise?.secondaryMuscles ?? null, muscle)) {
        week.indirectCounts[secondary] += 1;
      }
    }
    week.totalSets += 1;
    week.tonnage += log.weight * log.reps;
    if (log.isPr) week.prs += 1;
    const set = sessionIdsByWeek.get(week.key) ?? new Set<string>();
    set.add(session.id);
    sessionIdsByWeek.set(week.key, set);
  }

  for (const week of weeks.values()) {
    week.sessions = sessionIdsByWeek.get(week.key)?.size ?? 0;
    week.tonnage = Math.round(week.tonnage);
  }

  return Array.from(weeks.values()).sort(
    (a, b) => keyToLocalDate(a.key).getTime() - keyToLocalDate(b.key).getTime(),
  );
}

export function getDashboardDataFromState(state: TrainingState): DashboardData {
  const now = new Date();
  const weekStart = getWeekStart(now);
  const completed = completedSessions(state);

  let activeProgram =
    state.programs.find((program) => program.isActive && !program.isCustom) ??
    [...state.programs.filter((program) => !program.isCustom)].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    )[0] ??
    null;

  const activeSession =
    state.sessions
      .filter((session) => !session.completedAt)
      .sort((a, b) => time(b.startedAt) - time(a.startedAt))[0] ?? null;

  const weekSessions = completed.filter((session) => time(session.completedAt) >= weekStart.getTime());
  const recentSessions = completed.slice(0, 5).map(summarizeSession);

  let nextWorkout: WorkoutSummary | null = null;
  let programSummary: ProgramSummary | null = null;
  if (activeProgram) {
    const exerciseById = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));
    const workouts = [...activeProgram.workouts].sort((a, b) => a.dayIndex - b.dayIndex);
    programSummary = mapProgram(state, activeProgram);
    const workoutIds = new Set(workouts.map((workout) => workout.id));
    const lastSession = completed.find((session) => session.workoutId && workoutIds.has(session.workoutId));
    const lastIndex = workouts.findIndex((workout) => workout.id === lastSession?.workoutId);
    const nextIndex = workouts.length > 0 ? (lastIndex + 1) % workouts.length : -1;
    if (nextIndex >= 0) {
      nextWorkout = mapWorkout(workouts[nextIndex], exerciseById);
    }
  }

  const allWorking = weekSessions.flatMap((session) => session.setLogs.filter((log) => !log.isWarmup));
  const weekStats = {
    sessions: weekSessions.length,
    workingSets: allWorking.length,
    tonnage: Math.round(allWorking.reduce((sum, log) => sum + log.weight * log.reps, 0)),
    prs: allWorking.filter((log) => log.isPr).length,
  };

  const weeks = getVolumeWeeksFromState(state, 6);
  const allTimePrs = completed.reduce(
    (sum, session) => sum + session.setLogs.filter((log) => log.isPr && !log.isWarmup).length,
    0,
  );

  return {
    nowISO: now.toISOString(),
    activeProgram: programSummary,
    nextWorkout,
    activeSession: activeSession
      ? { id: activeSession.id, name: activeSession.name, startedAt: activeSession.startedAt }
      : null,
    weekStats,
    allTime: { sessions: completed.length, prs: allTimePrs },
    recentSessions,
    volumeWeek: weeks[weeks.length - 1],
    databaseAvailable: true,
  };
}

export function getProgramsPageDataFromState(state: TrainingState) {
  const lastMap = lastPerformedMap(state);
  const programs = [...state.programs]
    .filter((program) => !program.isCustom)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((program) => mapProgram(state, program));
  const custom = [...state.programs]
    .filter((program) => program.isCustom)
    .sort((a, b) => a.sortOrder - b.sortOrder)[0];
  return {
    programs,
    customProgram: custom ? mapProgram(state, custom, lastMap) : null,
  };
}

export function getProgramDetailFromState(state: TrainingState, id: string): ProgramSummary | null {
  const program = state.programs.find((item) => item.id === id);
  if (!program) return null;
  return mapProgram(state, program, lastPerformedMap(state));
}

export function getWorkoutEditorDataFromState(
  state: TrainingState,
  id: string,
): WorkoutEditorData | null {
  const exerciseOptions = getExerciseOptionsFromState(state);
  for (const program of state.programs) {
    const workout = program.workouts.find((item) => item.id === id);
    if (!workout) continue;
    const exerciseById = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));
    return {
      workout: {
        id: workout.id,
        name: workout.name,
        focus: workout.focus,
        notes: workout.notes ?? "",
        programId: program.id,
        programName: program.name,
        isProgramCustom: program.isCustom,
      },
      rows: [...workout.exercises]
        .sort((a, b) => a.order - b.order)
        .map((row) => {
          const exercise = exerciseById.get(row.exerciseId);
          return {
            id: row.id,
            exerciseId: row.exerciseId,
            exerciseName: exercise?.name ?? "Exercise",
            muscleGroup: exercise?.muscleGroup ?? "Chest",
            equipment: exercise?.equipment ?? "Other",
            cues: exercise?.cues ?? "",
            targetSets: row.targetSets,
            repsMin: row.repsMin,
            repsMax: row.repsMax,
            rpeMin: row.rpeMin,
            rpeMax: row.rpeMax,
            restSeconds: row.restSeconds,
            notes: row.notes ?? "",
            warmup: sanitizeWarmupConfig(
              row.warmup,
              defaultWarmupFor(
                exercise ?? { name: "Exercise", equipment: "Other" },
                row.order === 0,
              ),
            ),
          };
        }),
      exercises: exerciseOptions,
    };
  }
  return null;
}

export function getExerciseOptionsFromState(state: TrainingState): ExerciseOption[] {
  const logsByExercise = new Map<string, SetLogRecord[]>();
  for (const session of state.sessions) {
    if (!session.completedAt) continue;
    for (const log of session.setLogs) {
      if (log.isWarmup) continue;
      const list = logsByExercise.get(log.exerciseId) ?? [];
      list.push(log);
      logsByExercise.set(log.exerciseId, list);
    }
  }

  return [...state.exercises]
    .sort((a, b) => a.muscleGroup.localeCompare(b.muscleGroup) || a.name.localeCompare(b.name))
    .map((exercise) => {
      const logs = [...(logsByExercise.get(exercise.id) ?? [])].sort(
        (a, b) => time(a.completedAt) - time(b.completedAt),
      );
      let bestE1rm = 0;
      let lastWeight: number | null = null;
      let lastReps: number | null = null;
      let lastPerformedAt: string | null = null;
      for (const log of logs) {
        if (log.weight > 0) bestE1rm = Math.max(bestE1rm, epley1RM(log.weight, log.reps));
        if (!lastPerformedAt || time(log.completedAt) >= time(lastPerformedAt)) {
          lastPerformedAt = log.completedAt;
          lastWeight = log.weight;
          lastReps = log.reps;
        }
      }
      return {
        id: exercise.id,
        name: exercise.name,
        muscleGroup: exercise.muscleGroup,
        secondaryMuscles: exercise.secondaryMuscles,
        equipment: exercise.equipment,
        cues: exercise.cues,
        videoUrl: exercise.videoUrl ?? null,
        tempo: exercise.tempo ?? null,
        movementPattern: exercise.movementPattern ?? null,
        stretchBias: exercise.stretchBias ?? null,
        jointComfort: exercise.jointComfort ?? null,
        commonMistakes: exercise.commonMistakes ?? null,
        isCustom: exercise.isCustom,
        source: exercise.source ?? (exercise.isCustom ? "user" : "builtin"),
        lastPerformedAt,
        bestE1rm: Math.round(bestE1rm * 10) / 10,
        lastWeight,
        lastReps,
        timesLogged: logs.length,
      };
    });
}

export function getExercisesPageDataFromState(state: TrainingState) {
  const exercises = getExerciseOptionsFromState(state) as LibraryExercise[];
  const counts: Record<string, number> = {};
  for (const exercise of exercises) {
    counts[exercise.muscleGroup] = (counts[exercise.muscleGroup] ?? 0) + 1;
  }
  return { exercises, counts };
}

export function getExerciseProgressFromState(
  state: TrainingState,
  exerciseId: string,
): ExerciseProgressData | null {
  const exercise = state.exercises.find((item) => item.id === exerciseId);
  if (!exercise) return null;

  const bySession = new Map<
    string,
    {
      sessionId: string;
      completedAt: string;
      volume: number;
      bestE1rm: number;
      topWeight: number;
      topReps: number;
      prs: number;
      sets: number;
    }
  >();

  for (const session of state.sessions) {
    if (!session.completedAt) continue;
    for (const log of session.setLogs) {
      if (log.exerciseId !== exerciseId || log.isWarmup) continue;
      const entry = bySession.get(session.id) ?? {
        sessionId: session.id,
        completedAt: session.completedAt,
        volume: 0,
        bestE1rm: 0,
        topWeight: 0,
        topReps: 0,
        prs: 0,
        sets: 0,
      };
      const estimated = epley1RM(log.weight, log.reps);
      if (estimated > entry.bestE1rm) {
        entry.bestE1rm = estimated;
        entry.topReps = log.reps;
      }
      if (log.weight > entry.topWeight) entry.topWeight = log.weight;
      if (log.isPr) entry.prs += 1;
      entry.volume += log.weight * log.reps;
      entry.sets += 1;
      bySession.set(session.id, entry);
    }
  }

  const points: ExerciseProgressPoint[] = Array.from(bySession.values())
    .sort((a, b) => time(a.completedAt) - time(b.completedAt))
    .map((entry) => ({
      sessionId: entry.sessionId,
      date: entry.completedAt,
      label: formatDateShort(entry.completedAt),
      e1rm: Math.round(entry.bestE1rm * 10) / 10,
      topWeight: entry.topWeight,
      volume: Math.round(entry.volume),
      topReps: entry.topReps,
      sets: entry.sets,
      prs: entry.prs,
    }));

  const allTimePr = points.reduce((max, point) => Math.max(max, point.e1rm), 0);
  const latest = points[points.length - 1];
  const first = points[0];
  const changePct =
    first && latest && first.e1rm > 0
      ? Math.round(((latest.e1rm - first.e1rm) / first.e1rm) * 1000) / 10
      : null;

  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    muscleGroup: exercise.muscleGroup,
    equipment: exercise.equipment,
    points,
    allTimePr: Math.round(allTimePr * 10) / 10,
    latestE1rm: latest?.e1rm ?? 0,
    latestTopWeight: latest?.topWeight ?? 0,
    changePct,
    totalSessions: points.length,
  };
}

export function getAnalyticsPageDataFromState(state: TrainingState) {
  const weeks = getVolumeWeeksFromState(state, 6);
  const completed = completedSessions(state);
  const loggedIds = new Set<string>();
  let totalTonnage = 0;
  let totalHardSets = 0;
  let totalPrs = 0;
  for (const session of completed) {
    for (const log of session.setLogs) {
      if (log.isWarmup) continue;
      loggedIds.add(log.exerciseId);
      totalTonnage += log.weight * log.reps;
      totalHardSets += 1;
      if (log.isPr) totalPrs += 1;
    }
  }
  const exercises = state.exercises
    .filter((exercise) => loggedIds.has(exercise.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup,
      equipment: exercise.equipment,
    }));
  const defaultExercise =
    exercises.find((exercise) => exercise.name === "Barbell Bench Press") ?? exercises[0] ?? null;
  const initialProgress = defaultExercise
    ? getExerciseProgressFromState(state, defaultExercise.id)
    : null;
  return {
    weeks,
    exercises,
    initialExerciseId: defaultExercise?.id ?? null,
    initialProgress,
    summary: {
      totalSessions: completed.length,
      totalTonnage: Math.round(totalTonnage),
      totalHardSets,
      totalPrs,
    },
  };
}

export function getHistoryPageDataFromState(state: TrainingState) {
  const summaries = completedSessions(state).map(summarizeSession);
  const withDuration = summaries.filter((session) => session.durationSeconds);
  return {
    sessions: summaries,
    stats: {
      totalSessions: summaries.length,
      totalTonnage: Math.round(summaries.reduce((sum, session) => sum + session.tonnage, 0)),
      totalPrs: summaries.reduce((sum, session) => sum + session.prCount, 0),
      totalSets: summaries.reduce((sum, session) => sum + session.workingSets, 0),
      averageDuration: withDuration.length
        ? Math.round(
            withDuration.reduce((sum, session) => sum + (session.durationSeconds ?? 0), 0) /
              withDuration.length,
          )
        : 0,
    },
  };
}

export function getHistoryDetailFromState(state: TrainingState, id: string): HistoryDetail | null {
  const session = state.sessions.find((item) => item.id === id);
  if (!session) return null;
  const exerciseById = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));
  const workout = session.workoutId
    ? state.programs.flatMap((program) => program.workouts).find((item) => item.id === session.workoutId)
    : null;
  const targetByExercise = new Map<string, { order: number; target: string }>();
  if (workout) {
    for (const row of workout.exercises) {
      targetByExercise.set(row.exerciseId, {
        order: row.order,
        target: `${row.targetSets} × ${row.repsMin}–${row.repsMax} @ RPE ${row.rpeMin}–${row.rpeMax}`,
      });
    }
  }

  const groupsMap = new Map<string, HistoryDetailGroup>();
  for (const log of [...session.setLogs].sort((a, b) => time(a.completedAt) - time(b.completedAt))) {
    const exercise = exerciseById.get(log.exerciseId);
    let group = groupsMap.get(log.exerciseId);
    if (!group) {
      const target = targetByExercise.get(log.exerciseId);
      group = {
        exerciseId: log.exerciseId,
        name: exercise?.name ?? "Exercise",
        muscleGroup: exercise?.muscleGroup ?? "Chest",
        equipment: exercise?.equipment ?? "Other",
        cues: exercise?.cues ?? "",
        target: target?.target ?? null,
        sets: [],
        volume: 0,
        bestE1rm: 0,
      };
      groupsMap.set(log.exerciseId, group);
    }
    group.sets.push({
      id: log.id,
      setNumber: log.setNumber,
      weight: log.weight,
      reps: log.reps,
      rpe: log.rpe,
      isWarmup: log.isWarmup,
      isPr: log.isPr,
    });
    if (!log.isWarmup) {
      group.volume += log.weight * log.reps;
      group.bestE1rm = Math.max(group.bestE1rm, epley1RM(log.weight, log.reps));
    }
  }

  const groups = Array.from(groupsMap.entries())
    .map(([exerciseId, group]) => ({
      ...group,
      volume: Math.round(group.volume),
      bestE1rm: Math.round(group.bestE1rm * 10) / 10,
      order: targetByExercise.get(exerciseId)?.order ?? 999,
    }))
    .sort((a, b) => a.order - b.order)
    .map(({ order: _order, ...group }) => group);

  const working = session.setLogs.filter((log) => !log.isWarmup);
  return {
    id: session.id,
    name: session.name,
    focus: session.focus,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSeconds: session.durationSeconds,
    notes: session.notes,
    tonnage: Math.round(working.reduce((sum, log) => sum + log.weight * log.reps, 0)),
    workingSets: working.length,
    totalSets: session.setLogs.length,
    prCount: session.setLogs.filter((log) => log.isPr).length,
    bestE1rm: Math.round(
      working.reduce((max, log) => Math.max(max, epley1RM(log.weight, log.reps)), 0) * 10,
    ) / 10,
    groups,
  };
}

function mapActiveLog(log: SetLogRecord): ActiveSetLog {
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

function previousPerformanceFor(
  state: TrainingState,
  exerciseId: string,
  excludeSessionId: string,
): PreviousPerformance | null {
  const previous = completedSessions(state)
    .filter((session) => session.id !== excludeSessionId)
    .find((session) =>
      session.setLogs.some((log) => log.exerciseId === exerciseId && !log.isWarmup),
    );
  if (!previous || !previous.completedAt) return null;
  const sets = previous.setLogs
    .filter((log) => log.exerciseId === exerciseId && !log.isWarmup)
    .sort((a, b) => a.setNumber - b.setNumber);
  if (sets.length === 0) return null;
  const warmupSets = previous.setLogs
    .filter((log) => log.exerciseId === exerciseId && log.isWarmup)
    .sort(
      (a, b) =>
        (a.warmupIndex ?? a.setNumber) - (b.warmupIndex ?? b.setNumber),
    );
  return {
    sessionId: previous.id,
    completedAt: previous.completedAt,
    sets: sets.map((log) => ({
      setNumber: log.setNumber,
      weight: log.weight,
      reps: log.reps,
      rpe: log.rpe,
    })),
    warmupSets: warmupSets.map((log) => ({
      setNumber: log.warmupIndex ?? log.setNumber,
      weight: log.weight,
      reps: log.reps,
      rpe: log.rpe,
    })),
    volume: Math.round(sets.reduce((sum, log) => sum + log.weight * log.reps, 0)),
    bestE1rm:
      Math.round(sets.reduce((max, log) => Math.max(max, epley1RM(log.weight, log.reps)), 0) * 10) /
      10,
    topWeight: sets.reduce((max, log) => Math.max(max, log.weight), 0),
  };
}

export function getActiveSessionDataFromState(
  state: TrainingState,
  id: string,
): ActiveSessionData | null {
  const session = state.sessions.find((item) => item.id === id);
  if (!session) return null;
  const exerciseById = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));
  const workout = session.workoutId
    ? state.programs.flatMap((program) => program.workouts).find((item) => item.id === session.workoutId)
    : null;

  const logsByExercise = new Map<string, ActiveSetLog[]>();
  for (const log of [...session.setLogs].sort((a, b) => time(a.completedAt) - time(b.completedAt))) {
    const list = logsByExercise.get(log.exerciseId) ?? [];
    list.push(mapActiveLog(log));
    logsByExercise.set(log.exerciseId, list);
  }

  let baseExercises: ActiveExerciseData[];
  if (workout) {
    baseExercises = [...workout.exercises]
      .sort((a, b) => a.order - b.order)
      .map((row) => {
        const resolvedId = session.swaps?.[row.id] ?? row.exerciseId;
        const exercise = exerciseById.get(resolvedId);
        const swapped = Boolean(session.swaps?.[row.id]);
        return {
          workoutExerciseId: row.id,
          exerciseId: resolvedId,
          name: exercise?.name ?? "Exercise",
          muscleGroup: exercise?.muscleGroup ?? "Chest",
          equipment: exercise?.equipment ?? "Other",
          cues: exercise?.cues ?? "",
          videoUrl: exercise?.videoUrl ?? null,
          tempo: exercise?.tempo ?? null,
          movementPattern: exercise?.movementPattern ?? null,
          stretchBias: exercise?.stretchBias ?? null,
          jointComfort: exercise?.jointComfort ?? null,
          commonMistakes: exercise?.commonMistakes ?? null,
          coachNotes: row.notes,
          targetSets: row.targetSets,
          repsMin: row.repsMin,
          repsMax: row.repsMax,
          rpeMin: row.rpeMin,
          rpeMax: row.rpeMax,
          restSeconds: row.restSeconds,
          order: row.order,
          warmup: sanitizeWarmupConfig(
            session.warmupOverrides?.[row.id] ?? (swapped ? null : row.warmup),
            defaultWarmupFor(
              exercise ?? { name: "Exercise", equipment: "Other" },
              row.order === 0,
            ),
          ),
          logs: logsByExercise.get(resolvedId) ?? [],
          previous: previousPerformanceFor(state, resolvedId, session.id),
          sessionNote: session.exerciseNotes?.[row.id] ?? null,
        };
      });
  } else {
    baseExercises = session.setLogs.map((log, index) => {
      const exercise = exerciseById.get(log.exerciseId);
      return {
        workoutExerciseId: log.exerciseId,
        exerciseId: log.exerciseId,
        name: exercise?.name ?? "Exercise",
        muscleGroup: exercise?.muscleGroup ?? "Chest",
        equipment: exercise?.equipment ?? "Other",
        cues: exercise?.cues ?? "",
        videoUrl: exercise?.videoUrl ?? null,
        tempo: exercise?.tempo ?? null,
        movementPattern: exercise?.movementPattern ?? null,
        stretchBias: exercise?.stretchBias ?? null,
        jointComfort: exercise?.jointComfort ?? null,
        commonMistakes: exercise?.commonMistakes ?? null,
        coachNotes: null,
        targetSets: 3,
        repsMin: 8,
        repsMax: 12,
        rpeMin: 8,
        rpeMax: 9,
        restSeconds: 90,
        order: index,
        warmup: defaultWarmupFor(
          exercise ?? { name: "Exercise", equipment: "Other" },
          index === 0,
        ),
        logs: logsByExercise.get(log.exerciseId) ?? [],
        previous: previousPerformanceFor(state, log.exerciseId, session.id),
        sessionNote: null,
      };
    });
  }

  return {
    id: session.id,
    workoutId: session.workoutId,
    name: session.name,
    focus: session.focus,
    startedAt: session.startedAt,
    exercises: baseExercises,
  };
}

export function getWorkoutBuilderDataFromState(state: TrainingState) {
  const customProgram = state.programs.find((program) => program.isCustom) ?? null;
  return {
    customProgramId: customProgram?.id ?? null,
    exercises: getExerciseOptionsFromState(state),
  };
}

export function getRecentReadinessFromState(state: TrainingState, limit = 7): ReadinessRecord[] {
  return [...state.readiness]
    .sort((a, b) => time(b.date) - time(a.date))
    .slice(0, limit);
}

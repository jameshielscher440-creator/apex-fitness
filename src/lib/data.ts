import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { defaultWarmupFor } from "./warmup";
import {
  MUSCLE_GROUPS,
  type MuscleGroup,
} from "./constants";
import {
  dateKey,
  epley1RM,
  estimateWorkoutMinutes,
  formatDateShort,
  formatWeekRange,
  getWeekStart,
  keyToLocalDate,
} from "./utils";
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
} from "./types";

/* ------------------------------------------------------------------ */
/* Shared types & helpers                                              */
/* ------------------------------------------------------------------ */

type ProgramWithWorkouts = Prisma.ProgramGetPayload<{
  include: {
    workouts: {
      include: {
        exercises: {
          include: { exercise: true };
        };
      };
    };
  };
}>;

type WorkoutWithExercises = Prisma.WorkoutGetPayload<{
  include: {
    exercises: {
      include: { exercise: true };
    };
  };
}>;

type SessionForSummary = {
  id: string;
  name: string;
  focus: string | null;
  startedAt: Date;
  completedAt: Date | null;
  durationSeconds: number | null;
  setLogs: Array<{
    weight: number;
    reps: number;
    isWarmup: boolean;
    isPr: boolean;
  }>;
};

const programInclude = {
  workouts: {
    orderBy: { dayIndex: "asc" },
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: { exercise: true },
      },
    },
  },
} as const;

function emptyCounts(): Record<MuscleGroup, number> {
  return Object.fromEntries(MUSCLE_GROUPS.map((m) => [m, 0])) as Record<
    MuscleGroup,
    number
  >;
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

function summarizeSession(session: SessionForSummary): SessionSummary {
  const working = session.setLogs.filter((s) => !s.isWarmup);
  return {
    id: session.id,
    name: session.name,
    focus: session.focus,
    startedAt: session.startedAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
    durationSeconds: session.durationSeconds,
    tonnage: Math.round(
      working.reduce((sum, s) => sum + s.weight * s.reps, 0)
    ),
    workingSets: working.length,
    totalSets: session.setLogs.length,
    prCount: session.setLogs.filter((s) => s.isPr).length,
  };
}

function mapWorkout(
  workout: WorkoutWithExercises,
  lastPerformedAt: string | null = null
): WorkoutSummary {
  const exercises = workout.exercises.map((we) => ({
    workoutExerciseId: we.id,
    exerciseId: we.exerciseId,
    name: we.exercise.name,
    muscleGroup: we.exercise.muscleGroup,
    equipment: we.exercise.equipment,
    targetSets: we.targetSets,
    repsMin: we.repsMin,
    repsMax: we.repsMax,
    rpeMin: we.rpeMin,
    rpeMax: we.rpeMax,
    restSeconds: we.restSeconds,
    notes: we.notes,
  }));
  return {
    id: workout.id,
    name: workout.name,
    focus: workout.focus,
    dayIndex: workout.dayIndex,
    notes: workout.notes,
    estimatedMinutes: estimateWorkoutMinutes(exercises),
    totalSets: exercises.reduce((sum, e) => sum + e.targetSets, 0),
    exercises,
    lastPerformedAt,
  };
}

function mapProgram(
  program: ProgramWithWorkouts,
  lastPerformed?: Map<string, string>
): ProgramSummary {
  const workouts = program.workouts.map((w) =>
    mapWorkout(w, lastPerformed?.get(w.id) ?? null)
  );
  return {
    id: program.id,
    name: program.name,
    tagline: program.tagline,
    description: program.description,
    daysPerWeek: program.daysPerWeek,
    isActive: program.isActive,
    isCustom: program.isCustom,
    workouts,
    totalExercises: workouts.reduce((sum, w) => sum + w.exercises.length, 0),
    weeklySets: workouts.reduce((sum, w) => sum + w.totalSets, 0),
  };
}

async function getLastPerformedMap(
  workoutIds: string[]
): Promise<Map<string, string>> {
  if (workoutIds.length === 0) return new Map();
  const sessions = await prisma.session.findMany({
    where: {
      workoutId: { in: workoutIds },
      completedAt: { not: null },
    },
    orderBy: { completedAt: "desc" },
    select: { workoutId: true, completedAt: true },
  });
  const map = new Map<string, string>();
  for (const session of sessions) {
    if (session.workoutId && session.completedAt && !map.has(session.workoutId)) {
      map.set(session.workoutId, session.completedAt.toISOString());
    }
  }
  return map;
}

/* ------------------------------------------------------------------ */
/* Volume analytics                                                    */
/* ------------------------------------------------------------------ */

export async function getVolumeWeeksUnsafe(weeksBack = 6): Promise<VolumeWeek[]> {
  const currentStart = getWeekStart(new Date());
  const oldestStart = addDaysLocal(currentStart, -7 * (weeksBack - 1));

  const logs = await prisma.setLog.findMany({
    where: {
      isWarmup: false,
      session: { is: { completedAt: { gte: oldestStart } } },
    },
    select: {
      weight: true,
      reps: true,
      isPr: true,
      exercise: { select: { muscleGroup: true, secondaryMuscles: true } },
      session: { select: { id: true, completedAt: true } },
    },
  });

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

  for (const log of logs) {
    const completedAt = log.session.completedAt;
    if (!completedAt) continue;
    const week = weeks.get(dateKey(getWeekStart(completedAt)));
    if (!week) continue;
    const muscle = MUSCLE_GROUPS.find(
      (m) => m === log.exercise.muscleGroup
    ) as MuscleGroup | undefined;
    if (muscle) {
      week.counts[muscle] += 1;
      for (const secondary of parseSecondaryMuscles(log.exercise.secondaryMuscles ?? null, muscle)) {
        week.indirectCounts[secondary] += 1;
      }
    }
    week.totalSets += 1;
    week.tonnage += log.weight * log.reps;
    if (log.isPr) week.prs += 1;
    const set = sessionIdsByWeek.get(week.key) ?? new Set<string>();
    set.add(log.session.id);
    sessionIdsByWeek.set(week.key, set);
  }

  for (const week of weeks.values()) {
    week.sessions = sessionIdsByWeek.get(week.key)?.size ?? 0;
    week.tonnage = Math.round(week.tonnage);
  }

  return Array.from(weeks.values()).sort(
    (a, b) => keyToLocalDate(a.key).getTime() - keyToLocalDate(b.key).getTime()
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export async function getDashboardDataUnsafe(): Promise<DashboardData> {
  const now = new Date();
  const weekStart = getWeekStart(now);

  let activeProgram = await prisma.program.findFirst({
    where: { isActive: true, isCustom: false },
    include: programInclude,
  });
  if (!activeProgram) {
    activeProgram = await prisma.program.findFirst({
      where: { isCustom: false },
      orderBy: { sortOrder: "asc" },
      include: programInclude,
    });
  }

  const [activeSession, recentRaw, weekSessions, allTimeSessions, allTimePrs, weeks] =
    await Promise.all([
      prisma.session.findFirst({
        where: { completedAt: null },
        orderBy: { startedAt: "desc" },
        select: { id: true, name: true, startedAt: true },
      }),
      prisma.session.findMany({
        where: { completedAt: { not: null } },
        orderBy: { completedAt: "desc" },
        take: 5,
        select: {
          id: true,
          name: true,
          focus: true,
          startedAt: true,
          completedAt: true,
          durationSeconds: true,
          setLogs: {
            select: {
              weight: true,
              reps: true,
              isWarmup: true,
              isPr: true,
            },
          },
        },
      }),
      prisma.session.findMany({
        where: { completedAt: { gte: weekStart } },
        select: {
          setLogs: {
            where: { isWarmup: false },
            select: { weight: true, reps: true, isPr: true },
          },
        },
      }),
      prisma.session.count({ where: { completedAt: { not: null } } }),
      prisma.setLog.count({
        where: {
          isWarmup: false,
          isPr: true,
          session: { is: { completedAt: { not: null } } },
        },
      }),
      getVolumeWeeksUnsafe(6),
    ]);

  let nextWorkout: WorkoutSummary | null = null;
  let programSummary: ProgramSummary | null = null;

  if (activeProgram) {
    programSummary = mapProgram(activeProgram);
    const workoutIds = activeProgram.workouts.map((w) => w.id);
    const lastSession = workoutIds.length
      ? await prisma.session.findFirst({
          where: {
            workoutId: { in: workoutIds },
            completedAt: { not: null },
          },
          orderBy: { completedAt: "desc" },
          select: { workoutId: true },
        })
      : null;
    const lastIndex = activeProgram.workouts.findIndex(
      (w) => w.id === lastSession?.workoutId
    );
    const nextIndex =
      activeProgram.workouts.length > 0
        ? (lastIndex + 1) % activeProgram.workouts.length
        : -1;
    if (nextIndex >= 0) {
      nextWorkout = mapWorkout(activeProgram.workouts[nextIndex]);
    }
  }

  const allWorking = weekSessions.flatMap((s) => s.setLogs);
  const weekStats = {
    sessions: weekSessions.length,
    workingSets: allWorking.length,
    tonnage: Math.round(
      allWorking.reduce((sum, s) => sum + s.weight * s.reps, 0)
    ),
    prs: allWorking.filter((s) => s.isPr).length,
  };

  return {
    nowISO: now.toISOString(),
    activeProgram: programSummary,
    nextWorkout,
    activeSession: activeSession
      ? {
          id: activeSession.id,
          name: activeSession.name,
          startedAt: activeSession.startedAt.toISOString(),
        }
      : null,
    weekStats,
    allTime: { sessions: allTimeSessions, prs: allTimePrs },
    recentSessions: recentRaw.map((s) => summarizeSession(s)),
    volumeWeek: weeks[weeks.length - 1],
  };
}

/* ------------------------------------------------------------------ */
/* Programs                                                            */
/* ------------------------------------------------------------------ */

export async function getProgramsPageDataUnsafe() {
  const programs = await prisma.program.findMany({
    where: { isCustom: false },
    orderBy: { sortOrder: "asc" },
    include: programInclude,
  });

  const custom = await prisma.program.findFirst({
    where: { isCustom: true },
    include: programInclude,
  });

  const lastMap = custom
    ? await getLastPerformedMap(custom.workouts.map((w) => w.id))
    : new Map<string, string>();

  return {
    programs: programs.map((p) => mapProgram(p)),
    customProgram: custom ? mapProgram(custom, lastMap) : null,
  };
}

export async function getProgramDetailUnsafe(id: string) {
  const program = await prisma.program.findFirst({
    where: { id },
    include: programInclude,
  });
  if (!program) return null;

  const lastMap = await getLastPerformedMap(program.workouts.map((w) => w.id));
  return mapProgram(program, lastMap);
}

export async function getWorkoutEditorDataUnsafe(
  id: string
): Promise<WorkoutEditorData | null> {
  const workout = await prisma.workout.findUnique({
    where: { id },
    include: {
      program: true,
      exercises: {
        orderBy: { order: "asc" },
        include: { exercise: true },
      },
    },
  });
  if (!workout) return null;
  const exercises = await getExerciseOptionsUnsafe();
  return {
    workout: {
      id: workout.id,
      name: workout.name,
      focus: workout.focus,
      notes: workout.notes ?? "",
      programId: workout.programId,
      programName: workout.program.name,
      isProgramCustom: workout.program.isCustom,
    },
    rows: workout.exercises.map((we) => ({
      id: we.id,
      exerciseId: we.exerciseId,
      exerciseName: we.exercise.name,
      muscleGroup: we.exercise.muscleGroup,
      equipment: we.exercise.equipment,
      cues: we.exercise.cues,
      targetSets: we.targetSets,
      repsMin: we.repsMin,
      repsMax: we.repsMax,
      rpeMin: we.rpeMin,
      rpeMax: we.rpeMax,
      restSeconds: we.restSeconds,
      notes: we.notes ?? "",
      warmup: defaultWarmupFor(we.exercise, we.order === 0),
    })),
    exercises,
  };
}

/* ------------------------------------------------------------------ */
/* Exercise library                                                    */
/* ------------------------------------------------------------------ */

export async function getExerciseOptionsUnsafe(): Promise<ExerciseOption[]> {
  const exercises = await prisma.exercise.findMany({
    orderBy: [{ muscleGroup: "asc" }, { name: "asc" }],
    include: {
      setLogs: {
        where: {
          isWarmup: false,
          session: { is: { completedAt: { not: null } } },
        },
        select: {
          weight: true,
          reps: true,
          completedAt: true,
        },
      },
    },
  });

  return exercises.map((exercise) => {
    const logs = exercise.setLogs;
    let bestE1rm = 0;
    let lastWeight: number | null = null;
    let lastReps: number | null = null;
    let lastPerformedAt: string | null = null;
    for (const log of logs) {
      if (log.weight > 0) {
        bestE1rm = Math.max(bestE1rm, epley1RM(log.weight, log.reps));
      }
      if (!lastPerformedAt || log.completedAt > new Date(lastPerformedAt)) {
        lastPerformedAt = log.completedAt.toISOString();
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
      lastPerformedAt,
      bestE1rm: Math.round(bestE1rm * 10) / 10,
      lastWeight,
      lastReps,
      timesLogged: logs.length,
    };
  });
}

export async function getExercisesPageDataUnsafe() {
  const exercises = await getExerciseOptionsUnsafe();
  const counts: Record<string, number> = {};
  for (const exercise of exercises) {
    counts[exercise.muscleGroup] = (counts[exercise.muscleGroup] ?? 0) + 1;
  }
  return { exercises: exercises as LibraryExercise[], counts };
}

/* ------------------------------------------------------------------ */
/* Analytics & exercise progress                                       */
/* ------------------------------------------------------------------ */

export async function getExerciseProgressUnsafe(
  exerciseId: string
): Promise<ExerciseProgressData | null> {
  const exercise = await prisma.exercise.findUnique({
    where: { id: exerciseId },
    select: { id: true, name: true, muscleGroup: true, equipment: true },
  });
  if (!exercise) return null;

  const logs = await prisma.setLog.findMany({
    where: {
      exerciseId,
      isWarmup: false,
      session: { is: { completedAt: { not: null } } },
    },
    orderBy: { completedAt: "asc" },
    select: {
      weight: true,
      reps: true,
      isPr: true,
      completedAt: true,
      session: {
        select: { id: true, completedAt: true },
      },
    },
  });

  const bySession = new Map<
    string,
    {
      sessionId: string;
      completedAt: Date;
      volume: number;
      bestE1rm: number;
      topWeight: number;
      topReps: number;
      prs: number;
      sets: number;
    }
  >();

  for (const log of logs) {
    if (!log.session.completedAt) continue;
    const entry = bySession.get(log.session.id) ?? {
      sessionId: log.session.id,
      completedAt: log.session.completedAt,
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
    bySession.set(log.session.id, entry);
  }

  const points: ExerciseProgressPoint[] = Array.from(bySession.values())
    .sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime())
    .map((entry) => ({
      sessionId: entry.sessionId,
      date: entry.completedAt.toISOString(),
      label: formatDateShort(entry.completedAt),
      e1rm: Math.round(entry.bestE1rm * 10) / 10,
      topWeight: entry.topWeight,
      volume: Math.round(entry.volume),
      topReps: entry.topReps,
      sets: entry.sets,
      prs: entry.prs,
    }));

  const allTimePr = points.reduce((max, p) => Math.max(max, p.e1rm), 0);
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

export async function getAnalyticsPageDataUnsafe() {
  const weeks = await getVolumeWeeksUnsafe(6);

  const [loggedExercises, allLogs, sessionCount, prCount] = await Promise.all([
    prisma.exercise.findMany({
      where: {
        setLogs: {
          some: {
            isWarmup: false,
            session: { is: { completedAt: { not: null } } },
          },
        },
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        muscleGroup: true,
        equipment: true,
      },
    }),
    prisma.setLog.findMany({
      where: {
        isWarmup: false,
        session: { is: { completedAt: { not: null } } },
      },
      select: { weight: true, reps: true, isPr: true },
    }),
    prisma.session.count({ where: { completedAt: { not: null } } }),
    prisma.setLog.count({
      where: {
        isWarmup: false,
        isPr: true,
        session: { is: { completedAt: { not: null } } },
      },
    }),
  ]);

  const defaultExercise =
    loggedExercises.find((e) => e.name === "Barbell Bench Press") ??
    loggedExercises[0] ??
    null;
  const initialProgress = defaultExercise
    ? await getExerciseProgressUnsafe(defaultExercise.id)
    : null;

  const totalTonnage = allLogs.reduce(
    (sum, log) => sum + log.weight * log.reps,
    0
  );

  return {
    weeks,
    exercises: loggedExercises,
    initialExerciseId: defaultExercise?.id ?? null,
    initialProgress,
    summary: {
      totalSessions: sessionCount,
      totalTonnage: Math.round(totalTonnage),
      totalHardSets: allLogs.length,
      totalPrs: prCount,
    },
  };
}

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */

export async function getHistoryPageDataUnsafe() {
  const sessions = await prisma.session.findMany({
    where: { completedAt: { not: null } },
    orderBy: { completedAt: "desc" },
    select: {
      id: true,
      name: true,
      focus: true,
      startedAt: true,
      completedAt: true,
      durationSeconds: true,
      setLogs: {
        select: {
          weight: true,
          reps: true,
          isWarmup: true,
          isPr: true,
        },
      },
    },
  });

  const summaries = sessions.map((s) => summarizeSession(s));
  const withDuration = summaries.filter((s) => s.durationSeconds);
  const totalTonnage = summaries.reduce((sum, s) => sum + s.tonnage, 0);
  const totalPrs = summaries.reduce((sum, s) => sum + s.prCount, 0);
  const totalSets = summaries.reduce((sum, s) => sum + s.workingSets, 0);

  return {
    sessions: summaries,
    stats: {
      totalSessions: summaries.length,
      totalTonnage: Math.round(totalTonnage),
      totalPrs,
      totalSets,
      averageDuration: withDuration.length
        ? Math.round(
            withDuration.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0) /
              withDuration.length
          )
        : 0,
    },
  };
}

export async function getHistoryDetailUnsafe(
  id: string
): Promise<HistoryDetail | null> {
  const session = await prisma.session.findUnique({
    where: { id },
    include: {
      setLogs: {
        orderBy: { completedAt: "asc" },
        include: { exercise: true },
      },
      workout: {
        include: {
          exercises: {
            orderBy: { order: "asc" },
            include: { exercise: true },
          },
        },
      },
    },
  });
  if (!session) return null;

  const targetByExercise = new Map<
    string,
    { order: number; target: string }
  >();
  if (session.workout) {
    for (const we of session.workout.exercises) {
      targetByExercise.set(we.exerciseId, {
        order: we.order,
        target: `${we.targetSets} �- ${we.repsMin}–${we.repsMax} @ RPE ${we.rpeMin}–${we.rpeMax}`,
      });
    }
  }

  const groupsMap = new Map<string, HistoryDetailGroup>();
  for (const log of session.setLogs) {
    let group = groupsMap.get(log.exerciseId);
    if (!group) {
      const target = targetByExercise.get(log.exerciseId);
      group = {
        exerciseId: log.exerciseId,
        name: log.exercise.name,
        muscleGroup: log.exercise.muscleGroup,
        equipment: log.exercise.equipment,
        cues: log.exercise.cues,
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
      group.bestE1rm = Math.max(
        group.bestE1rm,
        epley1RM(log.weight, log.reps)
      );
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

  const working = session.setLogs.filter((s) => !s.isWarmup);
  const tonnage = Math.round(
    working.reduce((sum, s) => sum + s.weight * s.reps, 0)
  );
  const bestE1rm = working.reduce(
    (max, s) => Math.max(max, epley1RM(s.weight, s.reps)),
    0
  );

  return {
    id: session.id,
    name: session.name,
    focus: session.focus,
    startedAt: session.startedAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
    durationSeconds: session.durationSeconds,
    notes: session.notes,
    tonnage,
    workingSets: working.length,
    totalSets: session.setLogs.length,
    prCount: session.setLogs.filter((s) => s.isPr).length,
    bestE1rm: Math.round(bestE1rm * 10) / 10,
    groups,
  };
}

/* ------------------------------------------------------------------ */
/* Active workout                                                      */
/* ------------------------------------------------------------------ */

function mapActiveLog(log: {
  id: string;
  exerciseId: string;
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
  isWarmup: boolean;
  isPr: boolean;
  completedAt: Date;
}): ActiveSetLog {
  return {
    id: log.id,
    exerciseId: log.exerciseId,
    setNumber: log.setNumber,
    weight: log.weight,
    reps: log.reps,
    rpe: log.rpe,
    isWarmup: log.isWarmup,
    isPr: log.isPr,
    warmupIndex: null,
    completedAt: log.completedAt.toISOString(),
  };
}

async function getPreviousPerformance(
  exerciseId: string,
  excludeSessionId: string
): Promise<PreviousPerformance | null> {
  const previousSession = await prisma.session.findFirst({
    where: {
      completedAt: { not: null },
      id: { not: excludeSessionId },
      setLogs: {
        some: { exerciseId, isWarmup: false },
      },
    },
    orderBy: { completedAt: "desc" },
    select: {
      id: true,
      completedAt: true,
      setLogs: {
        where: { exerciseId, isWarmup: false },
        orderBy: { setNumber: "asc" },
        select: {
          setNumber: true,
          weight: true,
          reps: true,
          rpe: true,
        },
      },
    },
  });
  if (!previousSession || !previousSession.completedAt) return null;
  if (previousSession.setLogs.length === 0) return null;

  const volume = previousSession.setLogs.reduce(
    (sum, s) => sum + s.weight * s.reps,
    0
  );
  const bestE1rm = previousSession.setLogs.reduce(
    (max, s) => Math.max(max, epley1RM(s.weight, s.reps)),
    0
  );
  const topWeight = previousSession.setLogs.reduce(
    (max, s) => Math.max(max, s.weight),
    0
  );
  return {
    sessionId: previousSession.id,
    completedAt: previousSession.completedAt.toISOString(),
    sets: previousSession.setLogs,
    warmupSets: [],
    volume: Math.round(volume),
    bestE1rm: Math.round(bestE1rm * 10) / 10,
    topWeight,
  };
}

export async function getActiveSessionDataUnsafe(
  id: string
): Promise<ActiveSessionData | null> {
  const session = await prisma.session.findUnique({
    where: { id },
    include: {
      setLogs: {
        orderBy: { completedAt: "asc" },
        include: { exercise: true },
      },
      workout: {
        include: {
          exercises: {
            orderBy: { order: "asc" },
            include: { exercise: true },
          },
        },
      },
    },
  });
  if (!session) return null;

  const logsByExercise = new Map<string, ActiveSetLog[]>();
  for (const log of session.setLogs) {
    const list = logsByExercise.get(log.exerciseId) ?? [];
    list.push(mapActiveLog(log));
    logsByExercise.set(log.exerciseId, list);
  }

  let baseExercises: Array<{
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
    warmup: ReturnType<typeof defaultWarmupFor>;
  }>;

  if (session.workout) {
    baseExercises = session.workout.exercises.map((we) => ({
      workoutExerciseId: we.id,
      exerciseId: we.exerciseId,
      name: we.exercise.name,
      muscleGroup: we.exercise.muscleGroup,
      equipment: we.exercise.equipment,
      cues: we.exercise.cues,
      videoUrl: we.exercise.videoUrl ?? null,
      tempo: we.exercise.tempo ?? null,
      movementPattern: we.exercise.movementPattern ?? null,
      stretchBias: we.exercise.stretchBias ?? null,
      jointComfort: we.exercise.jointComfort ?? null,
      commonMistakes: we.exercise.commonMistakes ?? null,
      coachNotes: we.notes,
      targetSets: we.targetSets,
      repsMin: we.repsMin,
      repsMax: we.repsMax,
      rpeMin: we.rpeMin,
      rpeMax: we.rpeMax,
      restSeconds: we.restSeconds,
      order: we.order,
      warmup: defaultWarmupFor(we.exercise, we.order === 0),
    }));
  } else {
    // Defensive fallback if the originating workout was deleted.
    baseExercises = session.setLogs.map((log, index) => ({
      workoutExerciseId: log.exerciseId,
      exerciseId: log.exerciseId,
      name: log.exercise.name,
      muscleGroup: log.exercise.muscleGroup,
      equipment: log.exercise.equipment,
      cues: log.exercise.cues,
      videoUrl: log.exercise.videoUrl ?? null,
      tempo: log.exercise.tempo ?? null,
      movementPattern: log.exercise.movementPattern ?? null,
      stretchBias: log.exercise.stretchBias ?? null,
      jointComfort: log.exercise.jointComfort ?? null,
      commonMistakes: log.exercise.commonMistakes ?? null,
      coachNotes: null,
      targetSets: 3,
      repsMin: 8,
      repsMax: 12,
      rpeMin: 8,
      rpeMax: 9,
      restSeconds: 90,
      order: index,
      warmup: defaultWarmupFor(log.exercise, index === 0),
    }));
  }

  const exercises: ActiveExerciseData[] = await Promise.all(
    baseExercises.map(async (base) => ({
      ...base,
      logs: logsByExercise.get(base.exerciseId) ?? [],
      previous: await getPreviousPerformance(base.exerciseId, session.id),
    }))
  );

  return {
    id: session.id,
    workoutId: session.workoutId,
    name: session.name,
    focus: session.focus,
    startedAt: session.startedAt.toISOString(),
    exercises,
  };
}

/* ------------------------------------------------------------------ */
/* Cross-cutting data for custom workout builder                       */
/* ------------------------------------------------------------------ */

export async function getWorkoutBuilderDataUnsafe() {
  const customProgram = await prisma.program.findFirst({
    where: { isCustom: true },
    select: { id: true },
  });
  const exercises = await getExerciseOptionsUnsafe();
  return {
    customProgramId: customProgram?.id ?? null,
    exercises,
  };
}

/* ------------------------------------------------------------------ */
/* Safe database wrappers (Vercel / missing DB fallback)               */
/* ------------------------------------------------------------------ */

function emptyVolumeWeek(): VolumeWeek {
  return {
    key: "empty",
    startISO: new Date().toISOString(),
    label: "No data",
    rangeLabel: "No data",
    shortLabel: "-",
    isCurrent: true,
    counts: emptyCounts(),
    indirectCounts: emptyCounts(),
    totalSets: 0,
    tonnage: 0,
    sessions: 0,
    prs: 0,
  };
}

function emptyDashboard(): DashboardData {
  return {
    nowISO: new Date().toISOString(),
    activeProgram: null,
    nextWorkout: null,
    activeSession: null,
    weekStats: { sessions: 0, workingSets: 0, tonnage: 0, prs: 0 },
    allTime: { sessions: 0, prs: 0 },
    recentSessions: [],
    volumeWeek: emptyVolumeWeek(),
    databaseAvailable: false,
  };
}

function emptyAnalytics(): {
  weeks: VolumeWeek[];
  exercises: { id: string; name: string; muscleGroup: string; equipment: string }[];
  initialExerciseId: string | null;
  initialProgress: ExerciseProgressData | null;
  summary: { totalSessions: number; totalTonnage: number; totalHardSets: number; totalPrs: number };
} {
  return {
    weeks: [],
    exercises: [],
    initialExerciseId: null,
    initialProgress: null,
    summary: { totalSessions: 0, totalTonnage: 0, totalHardSets: 0, totalPrs: 0 },
  };
}

function emptyHistory() {
  return {
    sessions: [] as SessionSummary[],
    stats: {
      totalSessions: 0,
      totalTonnage: 0,
      totalPrs: 0,
      totalSets: 0,
      averageDuration: 0,
    },
  };
}

export async function getVolumeWeeks(weeksBack = 6): Promise<VolumeWeek[]> {
  try {
    return await getVolumeWeeksUnsafe(weeksBack);
  } catch (error) {
    console.warn("Training database unavailable; using empty volume data.", error);
    return [];
  }
}

export async function getDashboardData(): Promise<DashboardData> {
  try {
    return await getDashboardDataUnsafe();
  } catch (error) {
    console.warn("Training database unavailable; using empty dashboard.", error);
    return emptyDashboard();
  }
}

export async function getProgramsPageData() {
  try {
    return await getProgramsPageDataUnsafe();
  } catch (error) {
    console.warn("Training database unavailable; using empty programs.", error);
    return { programs: [] as ProgramSummary[], customProgram: null };
  }
}

export async function getProgramDetail(id: string) {
  try {
    return await getProgramDetailUnsafe(id);
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return null;
  }
}

export async function getWorkoutEditorData(id: string) {
  try {
    return await getWorkoutEditorDataUnsafe(id);
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return null;
  }
}

export async function getExerciseOptions(): Promise<ExerciseOption[]> {
  try {
    return await getExerciseOptionsUnsafe();
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return [];
  }
}

export async function getExercisesPageData() {
  try {
    return await getExercisesPageDataUnsafe();
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return { exercises: [] as LibraryExercise[], counts: {} as Record<string, number> };
  }
}

export async function getExerciseProgress(id: string) {
  try {
    return await getExerciseProgressUnsafe(id);
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return null;
  }
}

export async function getAnalyticsPageData() {
  try {
    return await getAnalyticsPageDataUnsafe();
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return emptyAnalytics();
  }
}

export async function getHistoryPageData() {
  try {
    return await getHistoryPageDataUnsafe();
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return emptyHistory();
  }
}

export async function getHistoryDetail(id: string) {
  try {
    return await getHistoryDetailUnsafe(id);
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return null;
  }
}

export async function getActiveSessionData(id: string) {
  try {
    return await getActiveSessionDataUnsafe(id);
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return null;
  }
}

export async function getWorkoutBuilderData() {
  try {
    return await getWorkoutBuilderDataUnsafe();
  } catch (error) {
    console.warn("Training database unavailable.", error);
    return { customProgramId: null, exercises: [] as ExerciseOption[] };
  }
}

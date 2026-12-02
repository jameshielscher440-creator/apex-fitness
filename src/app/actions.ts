"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getDashboardData, getExerciseProgress } from "@/lib/data";
import { MUSCLE_GROUPS, RPE_OPTIONS } from "@/lib/constants";
import { epley1RM } from "@/lib/utils";
import { normalizeVideoUrl } from "@/lib/youtube";
import { sanitizeSplit, type CustomSplit } from "@/lib/split-generator";
import { defaultWarmupFor } from "@/lib/warmup";
import { safeDb } from "@/lib/db-safe";
import type {
  ActiveSetLog,
  CreateWorkoutInput,
  LogSetResult,
  SaveWorkoutInput,
} from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fail(error: string) {
  return { ok: false as const, error };
}

function normalizeRpe(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  const rounded = Math.round(numeric * 2) / 2;
  return RPE_OPTIONS.includes(rounded) ? rounded : null;
}

function serializeLog(log: {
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

function validateWorkoutRows(
  rows: Array<{
    exerciseId: string;
    targetSets: number;
    repsMin: number;
    repsMax: number;
    rpeMin: number;
    rpeMax: number;
    restSeconds: number;
    notes: string;
  }>
) {
  if (!rows.length) return { ok: false as const, error: "Add at least one exercise." };
  if (rows.length > 16) {
    return { ok: false as const, error: "A workout can have at most 16 exercises." };
  }
  const ids = new Set<string>();
  for (const row of rows) {
    if (!row.exerciseId) return { ok: false as const, error: "Choose an exercise for every row." };
    if (ids.has(row.exerciseId)) {
      return { ok: false as const, error: "Each exercise can only appear once per workout." };
    }
    ids.add(row.exerciseId);
    const sets = Math.round(Number(row.targetSets));
    const repsMin = Math.round(Number(row.repsMin));
    const repsMax = Math.round(Number(row.repsMax));
    const rest = Math.round(Number(row.restSeconds));
    const rpeMin = Math.round(Number(row.rpeMin) * 2) / 2;
    const rpeMax = Math.round(Number(row.rpeMax) * 2) / 2;
    if (!Number.isFinite(sets) || sets < 1 || sets > 10) {
      return { ok: false as const, error: "Target sets must be between 1 and 10." };
    }
    if (
      !Number.isFinite(repsMin) ||
      !Number.isFinite(repsMax) ||
      repsMin < 1 ||
      repsMax > 50 ||
      repsMin > repsMax
    ) {
      return { ok: false as const, error: "Check the rep ranges — minimum must not exceed maximum." };
    }
    if (
      !RPE_OPTIONS.includes(rpeMin) ||
      !RPE_OPTIONS.includes(rpeMax) ||
      rpeMin > rpeMax
    ) {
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

async function assertExercisesExist(ids: string[]) {
  const found = await prisma.exercise.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  return found.length === ids.length;
}

/* ------------------------------------------------------------------ */
/* Programs                                                            */
/* ------------------------------------------------------------------ */

export async function createProgram(input: {
  name: string;
  tagline?: string;
  description?: string;
  daysPerWeek: number;
  sortOrder?: number;
  isCustom?: boolean;
}) {
  const name = (input.name ?? "").trim();
  if (!name) return fail("Give the program a name.");
  if (name.length > 80) return fail("Program name is too long.");
  const days = Math.round(Number(input.daysPerWeek));
  if (!Number.isFinite(days) || days < 1 || days > 7) return fail("Days per week must be between 1 and 7.");

  const program = await prisma.program.create({
    data: {
      name,
      tagline: (input.tagline ?? "").trim().slice(0, 120),
      description: (input.description ?? "").trim().slice(0, 500),
      daysPerWeek: days,
      isActive: false,
      isCustom: input.isCustom ?? true,
      sortOrder: input.sortOrder ?? 99,
    },
    select: { id: true },
  });
  revalidatePath("/programs");
  revalidatePath("/");
  return { ok: true as const, programId: program.id };
}

/* ------------------------------------------------------------------ */
/* Session lifecycle                                                   */
/* ------------------------------------------------------------------ */

export async function startWorkout(workoutId: string) {
  const workout = await prisma.workout.findUnique({
    where: { id: workoutId },
    select: { id: true, name: true, focus: true },
  });
  if (!workout) return fail("That workout no longer exists.");

  const active = await prisma.session.findFirst({
    where: { completedAt: null },
    orderBy: { startedAt: "desc" },
    select: { id: true },
  });
  if (active) {
    return { ok: true as const, sessionId: active.id, resumed: true };
  }

  const session = await prisma.session.create({
    data: {
      workoutId: workout.id,
      name: workout.name,
      focus: workout.focus,
      startedAt: new Date(),
    },
    select: { id: true },
  });
  revalidatePath("/");
  return { ok: true as const, sessionId: session.id, resumed: false };
}

export async function logSet(input: {
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null;
  isWarmup: boolean;
}): Promise<LogSetResult> {
  const weight = Number(input.weight);
  const reps = Math.round(Number(input.reps));
  const setNumber = Math.round(Number(input.setNumber));

  if (!Number.isFinite(weight) || weight < 0 || weight > 2000) {
    return fail("Enter a valid weight (0 for bodyweight).");
  }
  if (!Number.isFinite(reps) || reps < 1 || reps > 100) {
    return fail("Reps must be between 1 and 100.");
  }
  if (!Number.isFinite(setNumber) || setNumber < 1 || setNumber > 40) {
    return fail("That set number is out of range.");
  }
  const rpe = normalizeRpe(input.rpe);
  if (input.rpe != null && rpe == null) {
    return fail("RPE must be between 6 and 10 in 0.5 steps.");
  }

  const session = await prisma.session.findUnique({
    where: { id: input.sessionId },
    select: { id: true, workoutId: true, completedAt: true },
  });
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("This session is already complete.");

  const exercise = await prisma.exercise.findUnique({
    where: { id: input.exerciseId },
    select: { id: true, name: true },
  });
  if (!exercise) return fail("Exercise not found.");

  if (session.workoutId) {
    const belongs = await prisma.workoutExercise.findFirst({
      where: { workoutId: session.workoutId, exerciseId: input.exerciseId },
      select: { id: true },
    });
    if (!belongs) return fail("This exercise is not part of the current workout.");
  }

  const currentE1rm = input.isWarmup ? 0 : epley1RM(weight, reps);

  const [allHistorical, previousSession] = await Promise.all([
    prisma.setLog.findMany({
      where: {
        exerciseId: input.exerciseId,
        isWarmup: false,
        session: { is: { completedAt: { not: null } } },
      },
      select: { weight: true, reps: true },
    }),
    prisma.session.findFirst({
      where: {
        completedAt: { not: null },
        setLogs: { some: { exerciseId: input.exerciseId, isWarmup: false } },
      },
      orderBy: { completedAt: "desc" },
      select: {
        setLogs: {
          where: { exerciseId: input.exerciseId, isWarmup: false },
          select: { weight: true, reps: true },
        },
      },
    }),
  ]);

  const allTimeBest = allHistorical.reduce(
    (max, s) => Math.max(max, epley1RM(s.weight, s.reps)),
    0
  );
  const previousBest = (previousSession?.setLogs ?? []).reduce(
    (max, s) => Math.max(max, epley1RM(s.weight, s.reps)),
    0
  );
  const previousVolume = (previousSession?.setLogs ?? []).reduce(
    (sum, s) => sum + s.weight * s.reps,
    0
  );

  const isPr =
    !input.isWarmup && weight > 0 && currentE1rm > allTimeBest + 0.01;

  const log = await prisma.setLog.upsert({
    where: {
      sessionId_exerciseId_setNumber: {
        sessionId: input.sessionId,
        exerciseId: input.exerciseId,
        setNumber,
      },
    },
    update: {
      weight,
      reps,
      rpe,
      isWarmup: Boolean(input.isWarmup),
      isPr,
      completedAt: new Date(),
    },
    create: {
      sessionId: input.sessionId,
      exerciseId: input.exerciseId,
      setNumber,
      weight,
      reps,
      rpe,
      isWarmup: Boolean(input.isWarmup),
      isPr,
    },
  });

  const sessionLogs = await prisma.setLog.findMany({
    where: {
      sessionId: input.sessionId,
      exerciseId: input.exerciseId,
      isWarmup: false,
    },
    select: { weight: true, reps: true },
  });
  const volume = Math.round(
    sessionLogs.reduce((sum, s) => sum + s.weight * s.reps, 0)
  );

  return {
    ok: true,
    log: serializeLog(log),
    isPr,
    e1rm: Math.round(currentE1rm * 10) / 10,
    previousBest: Math.round(previousBest * 10) / 10,
    volume,
    previousVolume: Math.round(previousVolume),
  };
}

export async function deleteSetLog(setLogId: string) {
  const log = await prisma.setLog.findUnique({
    where: { id: setLogId },
    select: { session: { select: { completedAt: true } } },
  });
  if (!log) return fail("Set not found.");
  if (log.session.completedAt) return fail("This session is already complete.");
  await prisma.setLog.delete({ where: { id: setLogId } });
  return { ok: true as const };
}

export async function toggleSetWarmup(setLogId: string, isWarmup: boolean) {
  const log = await prisma.setLog.findUnique({
    where: { id: setLogId },
    select: {
      id: true,
      sessionId: true,
      exerciseId: true,
      weight: true,
      reps: true,
      session: { select: { completedAt: true } },
    },
  });
  if (!log) return fail("Set not found.");
  if (log.session.completedAt) return fail("This session is already complete.");

  let isPr = false;
  if (!isWarmup && log.weight > 0) {
    const historical = await prisma.setLog.findMany({
      where: {
        exerciseId: log.exerciseId,
        isWarmup: false,
        session: { is: { completedAt: { not: null } } },
      },
      select: { weight: true, reps: true },
    });
    const best = historical.reduce(
      (max, s) => Math.max(max, epley1RM(s.weight, s.reps)),
      0
    );
    isPr = epley1RM(log.weight, log.reps) > best + 0.01;
  }

  const updated = await prisma.setLog.update({
    where: { id: setLogId },
    data: { isWarmup, isPr },
  });

  const logs = await prisma.setLog.findMany({
    where: {
      sessionId: log.sessionId,
      exerciseId: log.exerciseId,
      isWarmup: false,
    },
    select: { weight: true, reps: true },
  });
  const volume = Math.round(
    logs.reduce((sum, s) => sum + s.weight * s.reps, 0)
  );

  return { ok: true as const, log: serializeLog(updated), volume };
}

export async function finishSession(sessionId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      startedAt: true,
      completedAt: true,
      setLogs: { select: { isWarmup: true } },
    },
  });
  if (!session) return fail("Session not found.");
  if (session.completedAt) return fail("This session is already complete.");
  const working = session.setLogs.filter((s) => !s.isWarmup).length;
  if (working === 0) {
    return fail("Log at least one working set before finishing.");
  }

  const now = new Date();
  const durationSeconds = Math.max(
    1,
    Math.round((now.getTime() - session.startedAt.getTime()) / 1000)
  );

  await prisma.session.update({
    where: { id: sessionId },
    data: { completedAt: now, durationSeconds },
  });

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/analytics");
  revalidatePath("/programs");
  return { ok: true as const, sessionId };
}

export async function discardSession(sessionId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { completedAt: true },
  });
  if (!session) return fail("Session not found.");
  if (session.completedAt) {
    return fail("Completed sessions cannot be discarded.");
  }
  await prisma.session.delete({ where: { id: sessionId } });
  revalidatePath("/");
  return { ok: true as const };
}

/* ------------------------------------------------------------------ */
/* Programs                                                            */
/* ------------------------------------------------------------------ */

export async function activateProgram(programId: string) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true, name: true, isCustom: true },
  });
  if (!program) return fail("Program not found.");
  if (program.isCustom && program.name === "Custom Workouts") {
    return fail("Custom workouts are always available and do not need activation.");
  }

  await prisma.$transaction([
    prisma.program.updateMany({
      where: { isCustom: false },
      data: { isActive: false },
    }),
    prisma.program.update({
      where: { id: programId },
      data: { isActive: true },
    }),
  ]);
  revalidatePath("/");
  revalidatePath("/programs");
  revalidatePath(`/programs/${programId}`);
  return { ok: true as const };
}

/* ------------------------------------------------------------------ */
/* Workout editor                                                      */
/* ------------------------------------------------------------------ */

export async function saveWorkout(workoutId: string, input: SaveWorkoutInput) {
  const workout = await prisma.workout.findUnique({
    where: { id: workoutId },
    select: { id: true, programId: true },
  });
  if (!workout) return fail("Workout not found.");

  const name = (input.name ?? "").trim();
  const focus = (input.focus ?? "").trim();
  if (!name) return fail("Give the workout a name.");
  if (name.length > 80) return fail("Workout name is too long.");

  const validation = validateWorkoutRows(input.rows);
  if (!validation.ok) return validation;

  const valid = await assertExercisesExist(input.rows.map((r) => r.exerciseId));
  if (!valid) return fail("One or more exercises could not be found.");

  await prisma.$transaction([
    prisma.workout.update({
      where: { id: workoutId },
      data: {
        name,
        focus: focus || "Custom session",
        notes: (input.notes ?? "").trim().slice(0, 500) || null,
      },
    }),
    prisma.workoutExercise.deleteMany({ where: { workoutId } }),
    prisma.workoutExercise.createMany({
      data: input.rows.map((row, index) => ({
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
      })),
    }),
  ]);

  revalidatePath("/programs");
  revalidatePath(`/programs/${workout.programId}`);
  revalidatePath("/");
  return { ok: true as const, programId: workout.programId };
}

export async function createWorkout(input: CreateWorkoutInput & { programId?: string | null }) {
  const name = (input.name ?? "").trim();
  const focus = (input.focus ?? "").trim();
  if (!name) return fail("Give the workout a name.");
  if (name.length > 80) return fail("Workout name is too long.");

  const validation = validateWorkoutRows(input.rows);
  if (!validation.ok) return validation;

  const valid = await assertExercisesExist(input.rows.map((r) => r.exerciseId));
  if (!valid) return fail("One or more exercises could not be found.");

  let program: { id: string } | null = null;
  if (input.programId) {
    program = await prisma.program.findUnique({
      where: { id: input.programId },
      select: { id: true },
    });
    if (!program) return fail("Target program not found.");
  } else {
    program = await prisma.program.findFirst({
      where: { isCustom: true },
      select: { id: true },
    });
    if (!program) {
      program = await prisma.program.create({
        data: {
          name: "Custom Workouts",
          tagline: "Your own sessions",
          description:
            "Build a session from the exercise library, set your targets, and start training.",
          isCustom: true,
          daysPerWeek: 0,
        },
        select: { id: true },
      });
    }
  }

  const last = await prisma.workout.aggregate({
    where: { programId: program.id },
    _max: { dayIndex: true },
  });
  const dayIndex = (last._max.dayIndex ?? -1) + 1;

  const workout = await prisma.workout.create({
    data: {
      programId: program.id,
      name,
      focus: focus || "Custom session",
      notes: (input.notes ?? "").trim().slice(0, 500) || null,
      dayIndex,
      exercises: {
        create: input.rows.map((row, index) => ({
          exerciseId: row.exerciseId,
          order: index,
          targetSets: row.targetSets,
          repsMin: row.repsMin,
          repsMax: row.repsMax,
          rpeMin: row.rpeMin,
          rpeMax: row.rpeMax,
          restSeconds: row.restSeconds,
          notes: row.notes || null,
        })),
      },
    },
    select: { id: true, programId: true },
  });

  revalidatePath("/programs");
  revalidatePath(`/programs/${program.id}`);
  revalidatePath("/");
  return { ok: true as const, workoutId: workout.id, programId: workout.programId };
}

export async function deleteWorkout(workoutId: string) {
  const workout = await prisma.workout.findUnique({
    where: { id: workoutId },
    select: {
      id: true,
      name: true,
      programId: true,
      program: { select: { isCustom: true } },
    },
  });
  if (!workout) return fail("Workout not found.");

  const active = await prisma.session.findFirst({
    where: { workoutId, completedAt: null },
    select: { id: true },
  });
  if (active) {
    return fail("Finish or discard the active session for this workout first.");
  }

  await prisma.workout.delete({ where: { id: workoutId } });
  revalidatePath("/programs");
  revalidatePath(`/programs/${workout.programId}`);
  revalidatePath("/");
  return {
    ok: true as const,
    programId: workout.programId,
    isCustom: workout.program.isCustom,
  };
}

/* ------------------------------------------------------------------ */
/* Exercise video                                                      */
/* ------------------------------------------------------------------ */

export async function updateExerciseVideo(exerciseId: string, videoUrl: string | null) {
  if (!exerciseId) return fail("Exercise not found.");
  const exercise = await prisma.exercise.findUnique({ where: { id: exerciseId }, select: { id: true } });
  if (!exercise) return fail("Exercise not found.");
  const normalized = normalizeVideoUrl(videoUrl);
  await prisma.exercise.update({ where: { id: exerciseId }, data: { videoUrl: normalized } });
  revalidatePath("/exercises");
  revalidatePath(`/exercises/${exerciseId}`);
  revalidatePath("/workouts");
  revalidatePath("/");
  return { ok: true as const, videoUrl: normalized };
}

/* ------------------------------------------------------------------ */
/* Focus-muscle split generation                                      */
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

export async function generateFocusProgram(input: {
  priorityMuscles: string[];
  trainingDays: number;
  sessionMinutes: number;
  equipment: string;
  focusBonusSets: number;
  expressMode?: boolean;
}) {
  const days = Math.max(2, Math.min(6, Math.round(Number(input.trainingDays) || 4)));
  const minutes = Number(input.sessionMinutes) || 60;
  const allowed = EQUIPMENT_ALLOW[input.equipment] ?? EQUIPMENT_ALLOW.commercial;
  const priority = new Set(input.priorityMuscles ?? []);
  const bonus = Math.max(0, Math.min(4, Number(input.focusBonusSets) || 2));
  const maxSets = minutes <= 30 ? 12 : minutes <= 45 ? 16 : minutes <= 60 ? 20 : minutes <= 75 ? 24 : 28;

  const programResult = await createProgram({
    name: "Focus Split",
    tagline: `${days}-day · Priority: ${(input.priorityMuscles ?? []).join(", ") || "balanced"}`,
    description: "Auto-generated from your focus muscles, schedule, and equipment. Edit anytime.",
    daysPerWeek: days,
    sortOrder: 10,
    isCustom: false,
  });
  if (!programResult.ok) return programResult;
  const programId = programResult.programId;

  const kinds: string[] =
    days === 2 ? ["full", "full"] :
    days === 3 ? ["full", "full", "full"] :
    days === 4 ? ["upper", "lower", "upper", "lower"] :
    days === 5 ? ["push", "pull", "legs", "upper", "lower"] :
    ["push", "pull", "legs", "push", "pull", "legs"];

  const usedExerciseIds = new Set<string>();

  for (let dayIndex = 0; dayIndex < kinds.length; dayIndex++) {
    const kind = kinds[dayIndex];
    const muscles = musclesForSession(kind);
    const rows: Array<{
      exerciseId: string;
      targetSets: number;
      repsMin: number;
      repsMax: number;
      rpeMin: number;
      rpeMax: number;
      restSeconds: number;
      notes: string;
      warmup: ReturnType<typeof defaultWarmupFor>;
    }> = [];

    let setsUsed = 0;
    for (const muscle of muscles) {
      if (setsUsed >= maxSets) break;
      const exercise = await prisma.exercise.findFirst({
        where: {
          muscleGroup: muscle,
          equipment: { in: allowed },
          id: { notIn: [...usedExerciseIds] },
        },
        orderBy: [{ isCustom: "asc" }, { name: "asc" }],
        select: { id: true, name: true, equipment: true },
      });
      if (!exercise) continue;
      usedExerciseIds.add(exercise.id);

      const isPriority = priority.has(muscle);
      const isCompound = /squat|deadlift|press|row|pull-up|chin/i.test(exercise.name);
      const baseSets = isCompound ? 3 : 2;
      const targetSets = Math.min(6, baseSets + (isPriority ? bonus : 0));
      if (setsUsed + targetSets > maxSets) {
        const remaining = maxSets - setsUsed;
        if (remaining < 2) continue;
        // trim
      }
      const finalSets = setsUsed + targetSets > maxSets ? Math.max(1, maxSets - setsUsed) : targetSets;
      setsUsed += finalSets;

      rows.push({
        exerciseId: exercise.id,
        targetSets: finalSets,
        repsMin: isCompound ? 5 : 10,
        repsMax: isCompound ? 8 : 15,
        rpeMin: 8,
        rpeMax: 9,
        restSeconds: isCompound ? 150 : 90,
        notes: isPriority ? "Focus priority: place early, push close to target RPE." : "Standard progression.",
        warmup: defaultWarmupFor(exercise, rows.length === 0),
      });
    }

    const workoutName = `${kind.charAt(0).toUpperCase() + kind.slice(1)} ${Math.ceil((dayIndex + 1) / (kind === "full" ? 1 : 2))}`.replace(" 1", "");
    const result = await createWorkout({
      name: `${workoutName} (Focus)`,
      focus: `${muscles.join(" · ")}${priority.size ? ` · Priority: ${[...priority].join(", ")}` : ""}`,
      notes: `Auto-generated focus split. ${minutes} min cap, ${allowed.join("/")}.`,
      rows: rows.map((r) => ({
        exerciseId: r.exerciseId,
        targetSets: r.targetSets,
        repsMin: r.repsMin,
        repsMax: r.repsMax,
        rpeMin: r.rpeMin,
        rpeMax: r.rpeMax,
        restSeconds: r.restSeconds,
        notes: r.notes,
        warmup: r.warmup,
      })),
      programId,
    });
    if (!result.ok) return result;
  }

  revalidatePath("/programs");
  revalidatePath("/");
  return { ok: true as const, programId };
}

/* ------------------------------------------------------------------ */
/* Readiness / recovery check-ins                                     */
/* ------------------------------------------------------------------ */

export async function saveReadinessCheckIn(input: {
  sleepHours: number;
  sleepQuality: number;
  soreness: number;
  energy: number;
  stress: number;
  steps?: number | null;
  notes?: string | null;
}) {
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

  await prisma.readinessCheckIn.create({
    data: {
      sleepHours,
      sleepQuality,
      soreness,
      energy,
      stress,
      steps,
      notes: (input.notes ?? "").trim().slice(0, 500) || null,
    },
  });
  revalidatePath("/training/readiness");
  revalidatePath("/");
  revalidatePath("/overview");
  return { ok: true as const };
}

export async function getRecentReadiness(limit = 7) {
  return prisma.readinessCheckIn.findMany({
    orderBy: { date: "desc" },
    take: limit,
  });
}

/* ------------------------------------------------------------------ */
/* Backup & restore (training)                                        */
/* ------------------------------------------------------------------ */

export async function exportTrainingBackup() {
  const [exercises, programs, sessions, readiness] = await Promise.all([
    prisma.exercise.findMany(),
    prisma.program.findMany({ include: { workouts: { include: { exercises: true }, orderBy: { dayIndex: "asc" } } }, orderBy: { sortOrder: "asc" } }),
    prisma.session.findMany({ include: { setLogs: true }, orderBy: { startedAt: "asc" } }),
    prisma.readinessCheckIn.findMany({ orderBy: { date: "asc" } }),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    exercises,
    programs,
    sessions,
    readiness,
  };
}

export async function importTrainingBackup(backup: any) {
  if (!backup || backup.version !== 1 || !Array.isArray(backup.exercises) || !Array.isArray(backup.programs)) {
    return fail("Invalid backup file.");
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.setLog.deleteMany();
      await tx.session.deleteMany();
      await tx.workoutExercise.deleteMany();
      await tx.workout.deleteMany();
      await tx.program.deleteMany();
      await tx.exercise.deleteMany();
      await tx.readinessCheckIn.deleteMany();

      for (const e of backup.exercises) {
        await tx.exercise.create({
          data: {
            id: e.id,
            name: e.name,
            muscleGroup: e.muscleGroup,
            secondaryMuscles: e.secondaryMuscles ?? null,
            equipment: e.equipment ?? "Other",
            cues: e.cues ?? "",
            videoUrl: e.videoUrl ?? null,
            tempo: e.tempo ?? null,
            movementPattern: e.movementPattern ?? null,
            stretchBias: e.stretchBias ?? null,
            jointComfort: e.jointComfort ?? null,
            commonMistakes: e.commonMistakes ?? null,
            isCustom: Boolean(e.isCustom),
            createdAt: e.createdAt ? new Date(e.createdAt) : undefined,
          },
        });
      }

      for (const p of backup.programs) {
        await tx.program.create({
          data: {
            id: p.id,
            name: p.name,
            tagline: p.tagline ?? "",
            description: p.description ?? "",
            daysPerWeek: p.daysPerWeek ?? 4,
            isActive: Boolean(p.isActive),
            isCustom: Boolean(p.isCustom),
            sortOrder: p.sortOrder ?? 0,
            createdAt: p.createdAt ? new Date(p.createdAt) : undefined,
            workouts: {
              create: (p.workouts ?? []).map((w: any) => ({
                id: w.id,
                name: w.name,
                focus: w.focus ?? "",
                dayIndex: w.dayIndex ?? 0,
                notes: w.notes ?? null,
                createdAt: w.createdAt ? new Date(w.createdAt) : undefined,
                updatedAt: w.updatedAt ? new Date(w.updatedAt) : undefined,
                exercises: {
                  create: (w.exercises ?? []).map((we: any) => ({
                    id: we.id,
                    exerciseId: we.exerciseId,
                    order: we.order ?? 0,
                    targetSets: we.targetSets ?? 3,
                    repsMin: we.repsMin ?? 8,
                    repsMax: we.repsMax ?? 12,
                    rpeMin: we.rpeMin ?? 8,
                    rpeMax: we.rpeMax ?? 9,
                    restSeconds: we.restSeconds ?? 90,
                    notes: we.notes ?? null,
                  })),
                },
              })),
            },
          },
        });
      }

      for (const s of backup.sessions ?? []) {
        await tx.session.create({
          data: {
            id: s.id,
            workoutId: s.workoutId ?? null,
            name: s.name,
            focus: s.focus ?? null,
            startedAt: s.startedAt ? new Date(s.startedAt) : new Date(),
            completedAt: s.completedAt ? new Date(s.completedAt) : null,
            durationSeconds: s.durationSeconds ?? null,
            notes: s.notes ?? null,
            createdAt: s.createdAt ? new Date(s.createdAt) : undefined,
            setLogs: {
              create: (s.setLogs ?? []).map((l: any) => ({
                id: l.id,
                exerciseId: l.exerciseId,
                setNumber: l.setNumber,
                weight: l.weight,
                reps: l.reps,
                rpe: l.rpe ?? null,
                isWarmup: Boolean(l.isWarmup),
                isPr: Boolean(l.isPr),
                completedAt: l.completedAt ? new Date(l.completedAt) : new Date(),
              })),
            },
          },
        });
      }

      for (const r of backup.readiness ?? []) {
        await tx.readinessCheckIn.create({
          data: {
            id: r.id,
            date: r.date ? new Date(r.date) : new Date(),
            sleepHours: r.sleepHours,
            sleepQuality: r.sleepQuality,
            soreness: r.soreness,
            energy: r.energy,
            stress: r.stress,
            steps: r.steps ?? null,
            notes: r.notes ?? null,
            createdAt: r.createdAt ? new Date(r.createdAt) : undefined,
          },
        });
      }
    });
    revalidatePath("/");
    revalidatePath("/programs");
    revalidatePath("/exercises");
    revalidatePath("/analytics");
    revalidatePath("/history");
    revalidatePath("/training/readiness");
    return { ok: true as const };
  } catch (error) {
    return fail("Import failed. Backup may be incompatible.");
  }
}

/* ------------------------------------------------------------------ */
/* AI assistant context                                                */
/* ------------------------------------------------------------------ */

export async function getAssistantContext() {
  const dashboard = await getDashboardData();
  const readiness = await safeDb(
    () => prisma.readinessCheckIn.findMany({ orderBy: { date: "desc" }, take: 3 }),
    [],
    "readiness lookup"
  );
  return { dashboard, readiness };
}

/* ------------------------------------------------------------------ */
/* Custom split creation (AI or local fallback)                       */
/* ------------------------------------------------------------------ */

export async function createCustomSplit(split: CustomSplit) {
  const sanitized = sanitizeSplit(split, split);
  const programResult = await createProgram({
    name: sanitized.name,
    tagline: sanitized.tagline ?? `${sanitized.daysPerWeek}-day`,
    description: sanitized.description ?? `${sanitized.generatedBy === "ai" ? "AI" : "Locally"} generated split.`,
    daysPerWeek: sanitized.daysPerWeek,
    sortOrder: 12,
    isCustom: false,
  });
  if (!programResult.ok) return programResult;
  const programId = programResult.programId;

  for (let i = 0; i < sanitized.days.length; i++) {
    const day = sanitized.days[i];
    const rows = [] as Array<{ exerciseId: string; targetSets: number; repsMin: number; repsMax: number; rpeMin: number; rpeMax: number; restSeconds: number; notes: string; warmup: ReturnType<typeof defaultWarmupFor> }>;
    for (const ex of day.exercises) {
      let exercise = await prisma.exercise.findFirst({ where: { name: ex.name }, select: { id: true } });
      if (!exercise) {
        exercise = await prisma.exercise.create({
          data: { name: ex.name, muscleGroup: ex.muscleGroup, equipment: "Other", cues: ex.notes ?? "", isCustom: true },
          select: { id: true },
        });
      }
      rows.push({
        exerciseId: exercise.id,
        targetSets: ex.targetSets,
        repsMin: ex.repsMin,
        repsMax: ex.repsMax,
        rpeMin: ex.rpeMin,
        rpeMax: ex.rpeMax,
        restSeconds: ex.restSeconds,
        notes: [ex.notes ?? "", ex.swaps?.length ? `Swaps: ${ex.swaps.join(", ")}` : ""].filter(Boolean).join(" ").slice(0, 500),
        warmup: defaultWarmupFor(
          { name: ex.name, equipment: "Other", muscleGroup: ex.muscleGroup },
          rows.length === 0,
        ),
      });
    }
    if (rows.length === 0) return fail(`Generated day "${day.name}" has no valid exercises.`);
    const result = await createWorkout({
      name: day.name,
      focus: day.focus,
      notes: day.notes ?? "",
      rows,
      programId,
    });
    if (!result.ok) return result;
  }

  revalidatePath("/programs");
  revalidatePath("/");
  return { ok: true as const, programId };
}

/* ------------------------------------------------------------------ */
/* Analytics reads                                                     */
/* ------------------------------------------------------------------ */

export async function fetchExerciseProgress(exerciseId: string) {
  if (!exerciseId) return null;
  return getExerciseProgress(exerciseId);
}

/* ------------------------------------------------------------------ */
/* Exercise library                                                    */
/* ------------------------------------------------------------------ */

export async function createCustomExercise(input: {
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
}) {
  const name = (input.name ?? "").trim();
  if (!name) return fail("Give the exercise a name.");
  if (name.length > 80) return fail("Exercise name is too long.");
  const muscleGroup = MUSCLE_GROUPS.find((m) => m === input.muscleGroup);
  if (!muscleGroup) return fail("Choose a muscle group.");

  const existing = await prisma.exercise.findFirst({
    where: { name },
    select: { id: true },
  });
  if (existing) return fail("An exercise with that name already exists.");

  const exercise = await prisma.exercise.create({
    data: {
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
    },
    select: { id: true },
  });

  revalidatePath("/exercises");
  return { ok: true as const, exerciseId: exercise.id };
}

/* ------------------------------------------------------------------ */
/* Edit any exercise (seeded or custom)                               */
/* ------------------------------------------------------------------ */

export async function updateExercise(input: {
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
}) {
  const id = (input.id ?? "").trim();
  if (!id) return fail("Exercise not found.");
  const name = (input.name ?? "").trim();
  if (!name) return fail("Give the exercise a name.");
  if (name.length > 80) return fail("Exercise name is too long.");
  const muscleGroup = MUSCLE_GROUPS.find((m) => m === input.muscleGroup);
  if (!muscleGroup) return fail("Choose a muscle group.");

  const exercise = await prisma.exercise.findUnique({ where: { id }, select: { id: true } });
  if (!exercise) return fail("Exercise not found.");

  // Unique name check (excluding self)
  const conflict = await prisma.exercise.findFirst({ where: { name, NOT: { id } }, select: { id: true } });
  if (conflict) return fail("An exercise with that name already exists.");

  await prisma.exercise.update({
    where: { id },
    data: {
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
    },
  });

  revalidatePath("/exercises");
  revalidatePath(`/exercises/${id}`);
  revalidatePath("/workouts");
  revalidatePath("/programs");
  revalidatePath("/");
  revalidatePath("/analytics");
  revalidatePath("/session");
  return { ok: true as const, exerciseId: id };
}

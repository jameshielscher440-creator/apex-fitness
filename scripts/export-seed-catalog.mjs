// Exports the built-in exercise library and starter programs from the local
// Prisma database into a static catalog that ships with the app. Vercel has no
// persistent SQLite, so every deployment must be able to start from this data.
import { PrismaClient } from "@prisma/client";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const prisma = new PrismaClient();

const exercises = await prisma.exercise.findMany({
  where: { isCustom: false },
  orderBy: [{ muscleGroup: "asc" }, { name: "asc" }],
});

const programs = await prisma.program.findMany({
  where: { isCustom: false, sortOrder: { lte: 2 } },
  orderBy: { sortOrder: "asc" },
  include: {
    workouts: {
      orderBy: { dayIndex: "asc" },
      include: { exercises: { orderBy: { order: "asc" } } },
    },
  },
});

const catalog = {
  version: 1,
  generatedAt: new Date().toISOString(),
  exercises: exercises.map((exercise) => ({
    id: exercise.id,
    name: exercise.name,
    muscleGroup: exercise.muscleGroup,
    secondaryMuscles: exercise.secondaryMuscles,
    equipment: exercise.equipment,
    cues: exercise.cues,
    videoUrl: exercise.videoUrl,
    tempo: exercise.tempo,
    movementPattern: exercise.movementPattern,
    stretchBias: exercise.stretchBias,
    jointComfort: exercise.jointComfort,
    commonMistakes: exercise.commonMistakes,
    isCustom: false,
    createdAt: exercise.createdAt.toISOString(),
  })),
  programs: programs.map((program) => ({
    id: program.id,
    name: program.name,
    tagline: program.tagline,
    description: program.description,
    daysPerWeek: program.daysPerWeek,
    isActive: program.isActive,
    isCustom: false,
    sortOrder: program.sortOrder,
    createdAt: program.createdAt.toISOString(),
    workouts: program.workouts.map((workout) => ({
      id: workout.id,
      programId: workout.programId,
      name: workout.name,
      focus: workout.focus,
      dayIndex: workout.dayIndex,
      notes: workout.notes,
      createdAt: workout.createdAt.toISOString(),
      updatedAt: workout.updatedAt.toISOString(),
      exercises: workout.exercises.map((row) => ({
        id: row.id,
        workoutId: row.workoutId,
        exerciseId: row.exerciseId,
        order: row.order,
        targetSets: row.targetSets,
        repsMin: row.repsMin,
        repsMax: row.repsMax,
        rpeMin: row.rpeMin,
        rpeMax: row.rpeMax,
        restSeconds: row.restSeconds,
        notes: row.notes,
      })),
    })),
  })),
};

const target = resolve("src/lib/apex/seed-catalog.json");
await mkdir(dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
console.log(
  `Wrote ${catalog.exercises.length} exercises and ${catalog.programs.length} programs to ${target}`,
);
await prisma.$disconnect();

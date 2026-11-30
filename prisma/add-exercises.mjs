// @ts-check
/** Non-destructive: upsert way-more exercises without clearing data. */
import { PrismaClient } from "@prisma/client";
import { extraExercises } from "./extra-exercises.mjs";

const prisma = new PrismaClient();

async function main() {
  let added = 0;
  let updated = 0;
  for (const item of extraExercises) {
    const data = {
      muscleGroup: item.muscleGroup,
      secondaryMuscles: item.secondaryMuscles ?? null,
      equipment: item.equipment ?? "Other",
      cues: item.cues ?? "",
      videoUrl: item.videoUrl ?? null,
      tempo: item.tempo ?? null,
      movementPattern: item.movementPattern ?? null,
      stretchBias: item.stretchBias ?? null,
      jointComfort: item.jointComfort ?? null,
      commonMistakes: item.commonMistakes ?? null,
    };
    const existing = await prisma.exercise.findUnique({ where: { name: item.name }, select: { id: true } });
    if (existing) {
      await prisma.exercise.update({ where: { id: existing.id }, data });
      updated += 1;
    } else {
      await prisma.exercise.create({ data: { name: item.name, isCustom: false, ...data } });
      added += 1;
    }
  }
  console.log(`Extra exercises: ${added} added, ${updated} updated. Nothing deleted.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

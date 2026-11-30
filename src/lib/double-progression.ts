import type { ActiveExerciseData, ActiveSetLog } from "@/lib/types";

export function doubleProgressionGuidance(
  exercise: ActiveExerciseData,
  workingLogs: ActiveSetLog[]
): string | null {
  const { repsMin, repsMax, rpeMax, targetSets } = exercise;
  if (workingLogs.length < targetSets) return null;

  const atTop = workingLogs.filter((log) => {
    const rpeOk = log.rpe == null || log.rpe <= rpeMax + 0.5;
    return log.reps >= repsMax && rpeOk;
  });

  if (atTop.length >= targetSets) {
    return `Hit top of ${repsMin}–${repsMax} rep range across sets at target RPE ${rpeMax} → increase weight next session and reset reps toward ${repsMin}.`;
  }

  const belowRange = workingLogs.filter((log) => log.reps < repsMin);
  if (belowRange.length > 0) {
    return `Some sets below ${repsMin} reps → keep weight, aim to reach ${repsMin}–${repsMax} across all working sets before increasing.`;
  }

  return `Working sets at target RPE but not all at ${repsMax} reps → repeat weight next session and add reps toward ${repsMax}.`;
}

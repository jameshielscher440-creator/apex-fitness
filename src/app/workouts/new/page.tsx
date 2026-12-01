"use client";

import { useApex } from "@/components/apex-provider";
import { getWorkoutBuilderDataFromState } from "@/lib/apex/selectors";
import { WorkoutBuilder } from "@/components/workout-builder";

export default function NewWorkoutPage() {
  const { state } = useApex();
  const { exercises } = getWorkoutBuilderDataFromState(state);

  return <WorkoutBuilder exercises={exercises} />;
}

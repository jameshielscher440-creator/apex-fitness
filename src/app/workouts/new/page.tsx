import type { Metadata } from "next";
import { getWorkoutBuilderData } from "@/lib/data";
import { WorkoutBuilder } from "@/components/workout-builder";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New workout",
};

export default async function NewWorkoutPage() {
  const { exercises } = await getWorkoutBuilderData();

  return <WorkoutBuilder exercises={exercises} />;
}

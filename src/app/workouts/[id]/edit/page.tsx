import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWorkoutEditorData } from "@/lib/data";
import { WorkoutEditor } from "@/components/workout-editor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit workout",
};

export default async function EditWorkoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getWorkoutEditorData(id);
  if (!data) notFound();

  return <WorkoutEditor data={data} />;
}

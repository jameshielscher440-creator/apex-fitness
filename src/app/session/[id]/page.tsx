import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveSessionData } from "@/lib/data";
import { safeDb } from "@/lib/db-safe";
import { WorkoutLogger } from "@/components/workout-logger";
import { ExerciseAudit } from "@/components/exercise-audit";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Active workout",
};

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [session, record] = await Promise.all([
    getActiveSessionData(id),
    safeDb(
      () =>
        prisma.session.findUnique({
          where: { id },
          select: { completedAt: true, workoutId: true },
        }),
      null,
      "session lookup"
    ),
  ]);

  if (!session || !record) notFound();
  if (record.completedAt) redirect(`/history/${id}`);
  if (!record.workoutId) {
    redirect("/");
  }

  return (
    <div>
      <ExerciseAudit session={session} />
      <WorkoutLogger session={session} />
    </div>
  );
}

"use client";

import Link from "next/link";
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Dumbbell } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { getActiveSessionDataFromState } from "@/lib/apex/selectors";
import { WorkoutLogger } from "@/components/workout-logger";
import { ExerciseAudit } from "@/components/exercise-audit";
import { EmptyState } from "@/components/ui/empty-state";

function LiveSession() {
  const params = useSearchParams();
  const router = useRouter();
  const { state } = useApex();
  const id = params.get("session") ?? "";
  const session = getActiveSessionDataFromState(state, id);
  const record = state.sessions.find((item) => item.id === id) ?? null;
  const completed = Boolean(record?.completedAt);

  useEffect(() => {
    if (!record) return;
    if (record.completedAt) router.replace(`/history/view?id=${id}`);
    else if (!record.workoutId) router.replace("/");
  }, [record, id, router]);

  if (!session || !record) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="Session not found"
        description="It may have been discarded or not synced to this device yet."
        action={
          <Link href="/" className="btn-primary">
            Back to dashboard
          </Link>
        }
      />
    );
  }

  if (completed || !record.workoutId) {
    return (
      <div className="card p-6 text-sm text-muted">
        {completed ? "This session is complete. Opening history…" : "Returning to dashboard…"}
      </div>
    );
  }

  return (
    <div>
      <WorkoutLogger session={session} />
      <ExerciseAudit session={session} />
    </div>
  );
}

export default function LiveSessionPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-faint">Loading session…</div>}>
      <LiveSession />
    </Suspense>
  );
}

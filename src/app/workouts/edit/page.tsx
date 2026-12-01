"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Dumbbell } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { getWorkoutEditorDataFromState } from "@/lib/apex/selectors";
import { WorkoutEditor } from "@/components/workout-editor";
import { EmptyState } from "@/components/ui/empty-state";

function EditWorkoutView() {
  const params = useSearchParams();
  const { state } = useApex();
  const data = getWorkoutEditorDataFromState(state, params.get("id") ?? "");

  if (!data) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="Workout not found"
        description="It may have been deleted or not synced to this device yet."
        action={
          <Link href="/programs" className="btn-primary">
            Browse programs
          </Link>
        }
      />
    );
  }

  return <WorkoutEditor data={data} />;
}

export default function EditWorkoutPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-faint">Loading workout…</div>}>
      <EditWorkoutView />
    </Suspense>
  );
}

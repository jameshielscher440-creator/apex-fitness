"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Dumbbell } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { getWorkoutEditorDataFromState } from "@/lib/apex/selectors";
import { WorkoutEditor } from "@/components/workout-editor";
import { EmptyState } from "@/components/ui/empty-state";

export default function EditWorkoutPage() {
  const params = useParams<{ id: string }>();
  const { state } = useApex();
  const data = getWorkoutEditorDataFromState(state, params?.id ?? "");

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

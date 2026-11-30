"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { startWorkout } from "@/app/actions";
import { toast } from "@/components/toast";
import { cn } from "@/lib/utils";

export function StartWorkoutButton({
  workoutId,
  label = "Start workout",
  variant = "primary",
  className,
  iconOnly = false,
}: {
  workoutId: string;
  label?: string;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleStart() {
    if (loading) return;
    setLoading(true);
    try {
      const result = await startWorkout(workoutId);
      if (!result.ok) {
        toast(result.error, "error");
        setLoading(false);
        return;
      }
      if (result.resumed) {
        toast("Resumed your active session.", "info");
      }
      router.push(`/session/${result.sessionId}`);
    } catch {
      toast("Could not start the session. Please try again.", "error");
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleStart}
      disabled={loading}
      aria-label={iconOnly ? label : undefined}
      className={cn(
        variant === "primary" && "btn-primary",
        variant === "secondary" && "btn-secondary",
        variant === "ghost" && "btn-ghost",
        iconOnly && "h-10 w-10 px-0",
        className
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Play className="h-4 w-4 fill-current" strokeWidth={2.2} />
      )}
      {!iconOnly && label}
    </button>
  );
}

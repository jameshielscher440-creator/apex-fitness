"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Dumbbell,
  Info,
  Layers3,
  Pencil,
  Plus,
  Timer,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { getProgramDetailFromState } from "@/lib/apex/selectors";
import {
  formatDuration,
  formatDateShort,
  formatNumber,
} from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { ActivateProgramButton } from "@/components/activate-program-button";
import { StartWorkoutButton } from "@/components/start-workout-button";
import { MuscleChip } from "@/components/ui/muscle-chip";
import { EmptyState } from "@/components/ui/empty-state";

function formatRest(seconds: number) {
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  const mins = Math.floor(seconds / 60);
  return `${mins}:${String(seconds % 60).padStart(2, "0")}`;
}

export function ProgramDetailView({ programId }: { programId: string }) {
  const { state } = useApex();
  const program = getProgramDetailFromState(state, programId);

  if (!program) {
    return (
      <div>
        <Link
          href="/programs"
          className="mb-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All programs
        </Link>
        <EmptyState
          icon={Dumbbell}
          title="Program not found"
          description="It may have been deleted or not synced to this device yet."
          action={
            <Link href="/programs" className="btn-primary">
              Browse programs
            </Link>
          }
        />
      </div>
    );
  }

  const averageMinutes = program.workouts.length
    ? Math.round(
        program.workouts.reduce((sum, w) => sum + w.estimatedMinutes, 0) /
          program.workouts.length
      )
    : 0;

  return (
    <div>
      <Link
        href="/programs"
        className="mb-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All programs
      </Link>

      <PageHeader
        eyebrow={program.tagline}
        title={program.name}
        description={program.description}
        actions={
          <>
            {program.isCustom ? (
              <Link href="/workouts/new" className="btn-primary">
                <Plus className="h-4 w-4" />
                New workout
              </Link>
            ) : (
              <ActivateProgramButton
                programId={program.id}
                isActive={program.isActive}
                className="h-10 px-3.5"
              />
            )}
            <Link href="/exercises" className="btn-secondary">
              <Dumbbell className="h-4 w-4" />
              Exercise library
            </Link>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Sessions / week",
            value: program.workouts.length || program.daysPerWeek,
            icon: CalendarDays,
          },
          { label: "Exercises", value: program.totalExercises, icon: Dumbbell },
          { label: "Weekly sets", value: program.weeklySets, icon: Layers3 },
          {
            label: "Avg. session",
            value: `~${averageMinutes} min`,
            icon: Timer,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
          >
            <div className="flex items-center justify-between">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                {stat.label}
              </p>
              <stat.icon className="h-3.5 w-3.5 text-white/20" />
            </div>
            <p className="mt-2 font-mono text-xl font-semibold tracking-tight text-ink tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {program.workouts.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="This program is empty"
          description="Add a custom workout from the exercise library and it will appear here."
          action={
            <Link href="/workouts/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              Build a workout
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {program.workouts.map((workout) => (
            <section
              key={workout.id}
              className="card animate-fade-up overflow-hidden"
            >
              <div className="flex flex-col gap-4 border-b border-white/[0.055] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.025] font-mono text-[11px] font-medium text-accent">
                    {String(workout.dayIndex + 1).padStart(2, "0")}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-semibold tracking-[-0.025em] text-ink">
                        {workout.name}
                      </h2>
                      {workout.lastPerformedAt && (
                        <span className="font-mono text-[9px] uppercase tracking-wider text-faint">
                          Last {formatDateShort(workout.lastPerformedAt)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] text-muted">{workout.focus}</p>
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[9px] uppercase tracking-wider text-faint">
                      <span className="inline-flex items-center gap-1">
                        <Dumbbell className="h-3 w-3" />
                        {workout.exercises.length} exercises
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Layers3 className="h-3 w-3" />
                        {workout.totalSets} sets
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Timer className="h-3 w-3" />~{workout.estimatedMinutes}{" "}
                        min
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/workouts/edit?id=${workout.id}`}
                    className="btn-secondary h-10 px-3 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  {workout.exercises.length > 0 ? (
                    <StartWorkoutButton
                      workoutId={workout.id}
                      label="Start"
                      className="h-10 text-xs"
                    />
                  ) : (
                    <Link
                      href={`/workouts/edit?id=${workout.id}`}
                      className="btn-primary h-10 text-xs"
                    >
                      Add exercises
                    </Link>
                  )}
                </div>
              </div>

              {workout.notes && (
                <div className="border-b border-white/[0.045] bg-white/[0.012] px-5 py-3">
                  <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent/60" />
                    {workout.notes}
                  </p>
                </div>
              )}

              <div className="p-2 sm:p-4">
                <div className="hidden grid-cols-[minmax(0,1fr)_64px_88px_84px_74px] gap-3 px-3 pb-2 sm:grid">
                  <span className="table-label">Exercise</span>
                  <span className="table-label text-center">Sets</span>
                  <span className="table-label text-center">Reps</span>
                  <span className="table-label text-center">RPE</span>
                  <span className="table-label text-right">Rest</span>
                </div>

                <div className="space-y-0.5">
                  {workout.exercises.map((exercise, index) => (
                    <div
                      key={exercise.workoutExerciseId}
                      className="group rounded-xl px-3 py-3 transition hover:bg-white/[0.025] sm:grid sm:grid-cols-[minmax(0,1fr)_64px_88px_84px_74px] sm:items-center sm:gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="w-4 shrink-0 font-mono text-[9px] text-white/20">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <p className="truncate text-[13px] font-medium text-ink">
                            {exercise.name}
                          </p>
                          <MuscleChip
                            muscle={exercise.muscleGroup}
                            className="hidden xl:inline-flex"
                          />
                        </div>
                        <p className="mt-1 pl-[26px] text-[10.5px] leading-relaxed text-faint">
                          {exercise.notes ?? exercise.equipment}
                        </p>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[26px] sm:mt-0 sm:block sm:pl-0 sm:text-center">
                        <span className="sm:hidden table-label">Sets</span>
                        <span className="font-mono text-xs tabular-nums text-ink">
                          {exercise.targetSets}
                        </span>
                        <span className="table-label sm:hidden">Reps</span>
                        <span className="font-mono text-xs tabular-nums text-ink sm:hidden">
                          {exercise.repsMin}–{exercise.repsMax}
                        </span>
                        <span className="table-label sm:hidden">RPE</span>
                        <span className="font-mono text-xs tabular-nums text-ink sm:hidden">
                          {exercise.rpeMin}–{exercise.rpeMax}
                        </span>
                        <span className="table-label sm:hidden">Rest</span>
                        <span className="font-mono text-xs tabular-nums text-ink sm:hidden">
                          {formatRest(exercise.restSeconds)}
                        </span>
                      </div>
                      <span className="hidden text-center font-mono text-xs tabular-nums text-muted sm:block">
                        {exercise.repsMin}–{exercise.repsMax}
                      </span>
                      <span className="hidden text-center font-mono text-xs tabular-nums text-muted sm:block">
                        {exercise.rpeMin}–{exercise.rpeMax}
                      </span>
                      <span className="hidden text-right font-mono text-[11px] tabular-nums text-muted sm:block">
                        {formatRest(exercise.restSeconds)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-white/[0.055] bg-white/[0.018] p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-[12px] font-medium text-ink">
            Prescriptions are a starting point.
          </p>
          <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-faint">
            Autoregulate with RPE. If performance dips for two sessions, cut one
            set per muscle or take a lighter week — recovery is where growth
            happens.
          </p>
        </div>
        <Link
          href="/analytics"
          className="btn-secondary shrink-0 text-xs"
        >
          View volume analytics
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <p className="mt-5 font-mono text-[9px] uppercase tracking-wider text-white/20">
        {formatNumber(program.weeklySets)} target working sets per week ·{" "}
        {formatDuration(averageMinutes * 60)} average session
      </p>
    </div>
  );
}

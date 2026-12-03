"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Dumbbell,
  Layers3,
  Pencil,
  Plus,
  Timer,
  Trash2,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { getProgramsPageDataFromState } from "@/lib/apex/selectors";
import { MUSCLE_GROUPS, MUSCLE_META } from "@/lib/constants";
import type { ProgramSummary } from "@/lib/types";
import { relativeDayLabel } from "@/lib/utils";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { ActivateProgramButton } from "@/components/activate-program-button";
import { StartWorkoutButton } from "@/components/start-workout-button";
import { EmptyState } from "@/components/ui/empty-state";
import { MuscleChip } from "@/components/ui/muscle-chip";

function weeklyDistribution(program: ProgramSummary) {
  const counts = MUSCLE_GROUPS.map((muscle) => {
    const count = program.workouts.reduce(
      (sum, workout) =>
        sum +
        workout.exercises
          .filter((exercise) => exercise.muscleGroup === muscle)
          .reduce((s, exercise) => s + exercise.targetSets, 0),
      0
    );
    return { muscle, count };
  }).filter((entry) => entry.count > 0);
  const total = counts.reduce((sum, entry) => sum + entry.count, 0);
  return { counts, total };
}

function ProgramCard({ program }: { program: ProgramSummary }) {
  const { deleteProgram } = useApex();
  const distribution = weeklyDistribution(program);
  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-2xl border bg-panel/90 p-5 transition-colors sm:p-6 ${
        program.isActive
          ? "border-accent/25 shadow-[0_0_50px_-28px_rgba(34,211,238,0.5)]"
          : "border-edge hover:border-edge-strong"
      }`}
    >
      {program.isActive && (
        <>
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/70 to-transparent" />
          <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-accent/[0.055] blur-3xl" />
        </>
      )}

      <div className="relative flex items-center justify-between gap-3">
        <span className="chip border-edge bg-panel-2 text-muted">
          {program.tagline}
        </span>
        <ActivateProgramButton
          programId={program.id}
          isActive={program.isActive}
        />
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Delete split "${program.name}"? This cannot be undone. No sample splits are re-added.`)) {
              deleteProgram(program.id);
            }
          }}
          className="btn-icon h-8 w-8"
          aria-label={`Delete ${program.name}`}
          title="Delete split"
        >
          <Trash2 className="h-3.5 w-3.5 text-danger" />
        </button>
      </div>

      <h2 className="relative mt-5 text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink">
        {program.name}
      </h2>
      <p className="relative mt-2 text-[12px] leading-relaxed text-muted">
        {program.description}
      </p>

      <div className="relative mt-5 grid grid-cols-3 gap-2">
        {[
          { label: "Days / wk", value: program.daysPerWeek, icon: CalendarDays },
          { label: "Lifts", value: program.totalExercises, icon: Dumbbell },
          { label: "Sets / wk", value: program.weeklySets, icon: Layers3 },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-edge bg-panel-2 px-3 py-2.5"
          >
            <stat.icon className="h-3.5 w-3.5 text-faint" />
            <p className="mt-2 font-mono text-lg font-semibold leading-none text-ink tabular-nums">
              {stat.value}
            </p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-wider text-faint">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="relative mt-5 flex-1">
        <p className="eyebrow mb-2">Weekly muscle distribution</p>
        <div className="flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full">
          {distribution.counts.map(({ muscle, count }) => (
            <span
              key={muscle}
              style={{
                width: `${(count / distribution.total) * 100}%`,
                backgroundColor: MUSCLE_META[muscle].color,
              }}
              title={`${muscle}: ${count} sets`}
            />
          ))}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5">
          {distribution.counts
            .sort((a, b) => b.count - a.count)
            .slice(0, 5)
            .map(({ muscle, count }) => (
              <span
                key={muscle}
                className="inline-flex items-center gap-1 font-mono text-[9px] text-faint"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: MUSCLE_META[muscle].color }}
                />
                {muscle} <span className="text-muted">{count}</span>
              </span>
            ))}
        </div>
      </div>

      <div className="relative mt-5 border-t border-edge pt-4">
        <div className="space-y-0.5">
          {program.workouts.slice(0, 7).map((workout) => (
            <Link
              key={workout.id}
              href={`/programs/view?id=${program.id}`}
              className="group/row flex items-center gap-3 rounded-lg px-1 py-[7px] transition hover:bg-panel-2"
            >
              <span className="w-5 font-mono text-[9px] text-faint">
                {String(workout.dayIndex + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12px] text-muted transition group-hover/row:text-ink">
                {workout.name}
              </span>
              <span className="shrink-0 font-mono text-[9px] text-faint">
                {workout.exercises.length} lifts · {workout.totalSets} sets
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Link
            href={`/programs/view?id=${program.id}`}
            className="btn-secondary flex-1 text-xs"
          >
            Open split
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          {program.isActive && program.workouts[0] && (
            <StartWorkoutButton
              workoutId={program.workouts[0].id}
              variant="primary"
              label="Day 1"
              className="text-xs"
            />
          )}
        </div>
      </div>
    </article>
  );
}

export default function ProgramsPage() {
  const { state } = useApex();
  const { programs, customProgram } = getProgramsPageDataFromState(state);

  return (
    <div>
      <PageHeader
        eyebrow="Training library"
        title="Programs & splits"
        description="Pick the split that fits your recovery, then let weekly volume and RPE targets do the thinking. Both plans are fully editable."
        actions={
          <>
            <Link href="/workouts/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              New custom workout
            </Link>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {programs.map((program) => (
          <ProgramCard key={program.id} program={program} />
        ))}
      </div>
      {programs.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={Layers3}
            title="No splits yet"
            description="You haven't created or activated any split. Nothing is re-seeded. Build a fresh one to start training."
            action={
              <Link href="/workouts/new" className="btn-primary">
                <Plus className="h-4 w-4" />
                Create Split
              </Link>
            }
          />
        </div>
      ) : null}

      <div className="mt-9">
        <SectionHeader
          title="Custom workouts"
          description="Your own sessions, independent of the active split. They keep their own progression history."
          action={
            <Link
              href="/workouts/new"
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent transition hover:text-accent-soft"
            >
              <Plus className="h-3.5 w-3.5" />
              Build a session
            </Link>
          }
        />

        {customProgram && customProgram.workouts.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {customProgram.workouts.map((workout) => (
              <article
                key={workout.id}
                className="card card-hover flex flex-col p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <MuscleChip
                    muscle={workout.exercises[0]?.muscleGroup ?? "Other"}
                  />
                  <Link
                    href={`/workouts/edit?id=${workout.id}`}
                    className="btn-icon h-8 w-8"
                    aria-label={`Edit ${workout.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <h3 className="mt-3.5 text-lg font-semibold tracking-[-0.02em] text-ink">
                  {workout.name}
                </h3>
                <p className="mt-1 text-[12px] text-muted">{workout.focus}</p>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[9px] uppercase tracking-wider text-faint">
                  <span className="inline-flex items-center gap-1">
                    <Dumbbell className="h-3 w-3" />
                    {workout.exercises.length} lifts
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Layers3 className="h-3 w-3" />
                    {workout.totalSets} sets
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Timer className="h-3 w-3" />~{workout.estimatedMinutes} min
                  </span>
                </div>
                {workout.lastPerformedAt && (
                  <p className="mt-3 text-[10px] text-faint">
                    Last trained {relativeDayLabel(workout.lastPerformedAt)}
                  </p>
                )}

                <div className="mt-auto flex items-center gap-2 pt-5">
                  <StartWorkoutButton
                    workoutId={workout.id}
                    label="Start"
                    className="flex-1 text-xs"
                  />
                  <Link
                    href={`/programs/view?id=${customProgram.id}`}
                    className="btn-ghost h-10 px-3 text-xs"
                  >
                    View
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Dumbbell}
            title="No custom workouts yet"
            description="Combine any exercises from the library, set your own rest times and RPE targets, and save it for the gym."
            action={
              <Link href="/workouts/new" className="btn-primary">
                <Plus className="h-4 w-4" />
                Build your first workout
              </Link>
            }
          />
        )}
      </div>

      <section className="mt-9 grid gap-4 rounded-2xl border border-edge bg-panel-2 p-5 sm:grid-cols-3">
        <div>
          <p className="eyebrow">How volume works</p>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            Weekly hard sets are counted only for working sets taken within ~3
            reps of failure. Warm-ups never count toward landmarks.
          </p>
        </div>
        <div>
          <p className="eyebrow">Autoregulation</p>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            RPE targets keep effort honest. If a set drifts above RPE 9, stop
            chasing load and bank the quality reps.
          </p>
        </div>
        <div>
          <p className="eyebrow">Progressive overload</p>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            Add reps first, then load. Estimated 1RM uses the Epley formula so
            every working set can reveal a new best.
          </p>
        </div>
      </section>

    </div>
  );
}

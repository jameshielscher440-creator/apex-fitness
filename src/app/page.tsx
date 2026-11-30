import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  ChevronRight,
  Clock,
  Dumbbell,
  Layers3,
  Pencil,
  Play,
  Timer,
  Trophy,
  Weight,
} from "lucide-react";
import { getDashboardData } from "@/lib/data";
import {
  dateKey,
  formatDateFull,
  formatDuration,
  formatElapsed,
  formatTonnage,
  relativeDayLabel,
} from "@/lib/utils";
import { MUSCLE_META, type MuscleGroup } from "@/lib/constants";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { VolumeBars } from "@/components/volume-bars";
import { StartWorkoutButton } from "@/components/start-workout-button";
import { EmptyState } from "@/components/ui/empty-state";
import { TrainingDataUnavailable } from "@/components/training-data-unavailable";
import { TrainingDataCache } from "@/components/training-data-cache";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
};

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const data = await getDashboardData();
  const now = new Date(data.nowISO);
  const greeting = greetingFor(now);
  const trainedToday = data.recentSessions.some(
    (session) =>
      session.completedAt &&
      dateKey(new Date(session.completedAt)) === dateKey(now)
  );
  const plannedSets = data.activeProgram?.weeklySets ?? 0;
  const completion =
    plannedSets > 0
      ? Math.min(100, Math.round((data.volumeWeek.totalSets / plannedSets) * 100))
      : 0;

  return (
    <div>
      <TrainingDataCache data={data} />
      <TrainingDataUnavailable databaseAvailable={data.databaseAvailable} />

      <PageHeader
        eyebrow={formatDateFull(now)}
        title={
          <>
            {greeting}
            <span className="text-accent">.</span>
          </>
        }
        description={
          data.activeSession
            ? "You have a session in progress. Your logged sets are already saved."
            : trainedToday
              ? "Today's work is in the books. Eat, recover, and come back stronger."
              : data.nextWorkout
                ? "Everything is set. Load the bar, log honest reps, repeat next week."
                : "Build a workout from the exercise library and start your first session."
        }
        actions={
          data.activeSession ? (
            <Link
              href={`/session/${data.activeSession.id}`}
              className="btn-primary"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume session
            </Link>
          ) : data.nextWorkout ? (
            <StartWorkoutButton
              workoutId={data.nextWorkout.id}
              label={`Start ${data.nextWorkout.name}`}
            />
          ) : null
        }
      />

      {data.activeSession && (
        <Link
          href={`/session/${data.activeSession.id}`}
          className="group mb-4 flex items-center gap-3.5 rounded-2xl border border-accent/20 bg-accent/[0.045] p-4 transition hover:border-accent/35 hover:bg-accent/[0.07]"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-40" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">
              {data.activeSession.name} · in progress
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
              {formatElapsed(
                Math.max(
                  0,
                  (now.getTime() - new Date(data.activeSession.startedAt).getTime()) /
                    1000
                )
              )}{" "}
              elapsed · all sets saved
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-accent transition group-hover:translate-x-0.5" />
        </Link>
      )}

      <div className="grid items-stretch gap-4 xl:grid-cols-[1.55fr_1fr]">
        {/* Next session hero */}
        {data.nextWorkout ? (
          <section className="relative flex animate-fade-up flex-col overflow-hidden rounded-3xl border border-white/[0.075] bg-gradient-to-br from-[#181d25] via-[#141820] to-[#101318] p-5 sm:p-7">
            <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-accent/[0.08] blur-3xl" />
            <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-12 right-2 select-none font-mono text-[190px] font-bold leading-none tracking-[-0.1em] text-white/[0.022]"
            >
              {String((data.nextWorkout.dayIndex ?? 0) + 1).padStart(2, "0")}
            </span>

            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <p className="eyebrow flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
                Next session
              </p>
              {data.activeProgram && (
                <Link
                  href={`/programs/${data.activeProgram.id}`}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] py-1.5 pl-2.5 pr-2 text-[10px] font-medium text-muted transition hover:border-white/20 hover:text-ink"
                >
                  <Layers3 className="h-3 w-3 text-accent/80" />
                  {data.activeProgram.name}
                  <ChevronRight className="h-3 w-3 text-faint transition group-hover:translate-x-0.5" />
                </Link>
              )}
            </div>

            <h2 className="relative mt-5 text-[38px] font-semibold leading-none tracking-[-0.045em] text-ink sm:text-[48px]">
              {data.nextWorkout.name}
            </h2>
            <p className="relative mt-2.5 text-sm text-muted">
              {data.nextWorkout.focus}
            </p>

            <div className="relative mt-5 flex flex-wrap gap-x-5 gap-y-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-faint">
                <Clock className="h-3.5 w-3.5 text-white/30" />~
                {data.nextWorkout.estimatedMinutes} min
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-faint">
                <Timer className="h-3.5 w-3.5 text-white/30" />
                {data.nextWorkout.totalSets} working sets
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-faint">
                <Dumbbell className="h-3.5 w-3.5 text-white/30" />
                {data.nextWorkout.exercises.length} exercises
              </span>
            </div>

            {data.nextWorkout.notes && (
              <p className="relative mt-4 max-w-xl text-[12px] leading-relaxed text-white/40">
                {data.nextWorkout.notes}
              </p>
            )}

            <div className="relative my-5 h-px w-full bg-white/[0.06]" />

            <div className="relative grid gap-x-8 sm:grid-cols-2">
              {data.nextWorkout.exercises.map((exercise, index) => {
                const meta =
                  MUSCLE_META[exercise.muscleGroup as MuscleGroup];
                return (
                  <div
                    key={exercise.workoutExerciseId}
                    className="flex items-center gap-3 border-b border-white/[0.045] py-[9px] last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0"
                  >
                    <span className="w-4 shrink-0 font-mono text-[9px] text-white/20">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span
                      className="h-1 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: meta?.color ?? "#64748b" }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[12px] text-white/65">
                      {exercise.name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-faint">
                      {exercise.targetSets} × {exercise.repsMin}–{exercise.repsMax}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="relative mt-6 flex flex-wrap items-center gap-2.5">
              <StartWorkoutButton
                workoutId={data.nextWorkout.id}
                label="Start session"
                className="sm:min-w-[172px]"
              />
              <Link
                href={`/workouts/${data.nextWorkout.id}/edit`}
                className="btn-ghost text-xs"
              >
                <Pencil className="h-3.5 w-3.5" />
                Customise
              </Link>
              {data.nextWorkout.lastPerformedAt && (
                <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-wider text-faint sm:block">
                  Last trained {relativeDayLabel(data.nextWorkout.lastPerformedAt)}
                </span>
              )}
            </div>
          </section>
        ) : (
          <section className="card animate-fade-up p-6">
            <EmptyState
              icon={Dumbbell}
              title="No next session yet"
              description="Create a custom workout or activate a program to get a recommendation."
              action={
                <Link href="/programs" className="btn-primary">
                  Browse programs
                </Link>
              }
            />
          </section>
        )}

        {/* Week summary */}
        <section className="card flex animate-fade-up flex-col p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Week load</p>
              <p className="mt-1 text-[13px] font-medium text-ink">
                {data.volumeWeek.rangeLabel}
              </p>
            </div>
            <span className="chip border-accent/20 bg-accent/[0.06] text-accent">
              In progress
            </span>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center py-6">
            <div
              className="relative grid h-[142px] w-[142px] place-items-center rounded-full"
              style={{
                background: `conic-gradient(#22d3ee ${completion}%, rgba(255,255,255,0.055) 0)`,
              }}
            >
              <div className="absolute inset-[5px] rounded-full bg-[#14171e]" />
              <div className="relative flex flex-col items-center">
                <span className="font-mono text-[34px] font-semibold leading-none tracking-[-0.06em] text-ink tabular-nums">
                  {completion}
                  <span className="text-lg text-muted">%</span>
                </span>
                <span className="mt-2 font-mono text-[8px] uppercase tracking-[0.16em] text-faint">
                  weekly sets
                </span>
              </div>
            </div>
            <p className="mt-4 text-center text-[12px] text-muted">
              <span className="font-mono font-medium text-ink">
                {data.volumeWeek.totalSets}
              </span>{" "}
              of {plannedSets || "—"} planned hard sets
            </p>
            <p className="mt-1 text-center font-mono text-[9px] uppercase tracking-wider text-faint">
              {data.weekStats.sessions}{" "}
              {data.weekStats.sessions === 1 ? "session" : "sessions"} ·{" "}
              {formatTonnage(data.weekStats.tonnage)} lifted
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.055] bg-white/[0.02] p-3.5">
            <div className="flex items-center gap-2">
              <p className="eyebrow flex-1">Active split</p>
              <Link
                href={
                  data.activeProgram
                    ? `/programs/${data.activeProgram.id}`
                    : "/programs"
                }
                className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-accent transition hover:text-accent-soft"
              >
                View <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <p className="mt-2 text-sm font-semibold text-ink">
              {data.activeProgram?.name ?? "No active program"}
            </p>
            <p className="mt-1 text-[11px] text-faint">
              {data.activeProgram
                ? `${data.activeProgram.daysPerWeek} sessions/week · ${data.activeProgram.weeklySets} planned sets`
                : "Pick a split to get daily recommendations."}
            </p>
          </div>
        </section>
      </div>

      {/* Weekly stats */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Sessions this week"
          value={data.weekStats.sessions}
          detail={`${data.allTime.sessions} all time`}
          icon={CalendarCheck}
        />
        <StatCard
          label="Hard sets"
          value={data.weekStats.workingSets}
          detail="Warm-ups excluded"
          icon={Layers3}
          accent
        />
        <StatCard
          label="Tonnage"
          value={formatTonnage(data.weekStats.tonnage)}
          detail="Working volume"
          icon={Weight}
        />
        <StatCard
          label="PR sets"
          value={data.weekStats.prs}
          detail={`${data.allTime.prs} all time`}
          icon={Trophy}
        />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1.45fr_1fr]">
        <section className="card p-5 sm:p-6">
          <SectionHeader
            title="Hard sets by muscle"
            description={`Week of ${data.volumeWeek.rangeLabel} · compared with hypertrophy landmarks`}
            action={
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent transition hover:text-accent-soft"
              >
                Analytics <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <VolumeBars week={data.volumeWeek} />
          <p className="mt-4 border-t border-white/[0.05] pt-3 text-[10px] leading-relaxed text-faint">
            MEV = minimum effective volume · MAV = maximum adaptive volume · MRV
            = maximum recoverable volume. Use these as starting heuristics, not
            hard rules.
          </p>
        </section>

        <section className="card p-5 sm:p-6">
          <SectionHeader
            title="Recent sessions"
            description="Your last five completed workouts"
            action={
              <Link
                href="/history"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent transition hover:text-accent-soft"
              >
                History <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {data.recentSessions.length === 0 ? (
            <EmptyState
              icon={Dumbbell}
              title="No sessions yet"
              description="Your completed workouts will show up here."
            />
          ) : (
            <div className="space-y-1">
              {data.recentSessions.map((session) => (
                <Link
                  key={session.id}
                  href={`/history/${session.id}`}
                  className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-white/[0.035]"
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/[0.06] bg-white/[0.025] font-mono text-[9px] uppercase leading-tight text-faint">
                    <span className="text-[11px] font-medium text-muted">
                      {new Date(session.completedAt ?? session.startedAt).getDate()}
                    </span>
                    <span>
                      {new Intl.DateTimeFormat("en-US", { month: "short" }).format(
                        new Date(session.completedAt ?? session.startedAt)
                      )}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[13px] font-medium text-ink">
                        {session.name}
                      </p>
                      {session.prCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-1.5 py-0.5 font-mono text-[8px] font-medium uppercase tracking-wider text-amber-200">
                          <Trophy className="h-2.5 w-2.5" />
                          {session.prCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-faint">
                      {relativeDayLabel(session.completedAt ?? session.startedAt)} ·{" "}
                      {formatDuration(session.durationSeconds)} ·{" "}
                      {session.workingSets} sets
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-[10px] tabular-nums text-muted">
                      {formatTonnage(session.tonnage)}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-white/20 transition group-hover:text-accent" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarCheck,
  Clock,
  Info,
  Layers3,
  Timer,
  Trash2,
  Trophy,
  Weight,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { getHistoryDetailFromState } from "@/lib/apex/selectors";
import {
  formatDateFull,
  formatDuration,
  formatNumber,
  formatRpe,
  formatTonnage,
  formatWeight,
} from "@/lib/utils";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { MuscleChip } from "@/components/ui/muscle-chip";

export function HistoryDetailView({ sessionId }: { sessionId: string }) {
  const { state, deleteSession } = useApex();
  const router = useRouter();
  const session = getHistoryDetailFromState(state, sessionId);

  if (!session) {
    return (
      <div>
        <Link
          href="/history"
          className="mb-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All sessions
        </Link>
        <div className="card px-6 py-14 text-center">
          <CalendarCheck className="mx-auto h-6 w-6 text-faint" />
          <p className="mt-3 text-sm font-medium text-ink">Session not found</p>
          <p className="mt-1 text-xs text-faint">
            It may not have synced to this device yet.
          </p>
        </div>
      </div>
    );
  }

  const completedAt = session.completedAt ?? session.startedAt;
  const startedAt = new Date(session.startedAt);
  const startTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(startedAt);
  const finishTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(completedAt));

  return (
    <div>
      <Link
        href="/history"
        className="mb-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-faint transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All sessions
      </Link>

      <PageHeader
        eyebrow={formatDateFull(completedAt)}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {session.name}
            {session.prCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/25 bg-amber-300/[0.08] px-2.5 py-1 align-middle font-mono text-[10px] font-medium uppercase tracking-wider text-amber-200">
                <Trophy className="h-3 w-3" />
                {session.prCount} PR{session.prCount === 1 ? "" : "s"}
              </span>
            )}
          </span>
        }
        description={
          session.focus
            ? `${session.focus} · ${startTime} – ${finishTime}`
            : `${startTime} – ${finishTime}`
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!window.confirm("Delete this workout from History? All sets, volume, and PRs from this session will be removed.")) return;
                const result = deleteSession(sessionId);
                if (!result.ok) { toast(result.error ?? "Could not delete workout.", "error"); return; }
                toast("Workout deleted", "success");
                router.push("/history");
              }}
              className="btn h-10 px-3 text-xs border border-danger/40 text-danger hover:bg-danger/10"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Workout
            </button>
            <Link href="/analytics" className="btn-secondary h-10 text-xs">
              View progress
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Duration"
          value={formatDuration(session.durationSeconds)}
          detail={`${startTime} – ${finishTime}`}
          icon={Timer}
        />
        <StatCard
          label="Tonnage"
          value={formatTonnage(session.tonnage)}
          detail="working sets only"
          icon={Weight}
          accent
        />
        <StatCard
          label="Working sets"
          value={session.workingSets}
          detail={`${session.totalSets} total incl. warm-ups`}
          icon={Layers3}
        />
        <StatCard
          label="Best e1RM"
          value={session.bestE1rm > 0 ? `${session.bestE1rm} kg` : "—"}
          detail="Epley estimate"
          icon={Trophy}
        />
      </div>

      {session.notes && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-edge bg-panel-2 px-4 py-3">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent/60" />
          <p className="text-[12px] leading-relaxed text-muted">{session.notes}</p>
        </div>
      )}

      <div className="mt-5 space-y-4">
        {session.groups.map((group, groupIndex) => {
          const working = group.sets.filter((set) => !set.isWarmup);
          return (
            <section
              key={group.exerciseId}
              className="card animate-fade-up overflow-hidden"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-edge p-4 sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-edge bg-panel-2 font-mono text-[10px] text-faint">
                    {String(groupIndex + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
                        {group.name}
                      </h2>
                      <MuscleChip muscle={group.muscleGroup} />
                    </div>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-faint">
                      {group.target ?? `${working.length} working sets logged`}
                      {group.equipment ? ` · ${group.equipment}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-5">
                  <div className="text-right">
                    <p className="font-mono text-[8px] uppercase tracking-wider text-faint">
                      Volume
                    </p>
                    <p className="mt-0.5 font-mono text-[13px] font-medium tabular-nums text-ink">
                      {formatNumber(group.volume)} kg
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[8px] uppercase tracking-wider text-faint">
                      Best e1RM
                    </p>
                    <p className="mt-0.5 font-mono text-[13px] font-medium tabular-nums text-ink">
                      {group.bestE1rm > 0 ? `${group.bestE1rm} kg` : "—"}
                    </p>
                  </div>
                  <Link
                    href={`/analytics?exercise=${group.exerciseId}`}
                    className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-accent transition hover:text-accent-soft"
                  >
                    Trend <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>

              <div className="p-2 sm:p-4">
                <div className="hidden grid-cols-[40px_minmax(0,1fr)_90px_70px_72px_64px] gap-3 px-3 pb-2 sm:grid">
                  <span className="table-label">Set</span>
                  <span className="table-label">Load</span>
                  <span className="table-label text-right">Volume</span>
                  <span className="table-label text-center">RPE</span>
                  <span className="table-label text-center">Type</span>
                  <span className="table-label text-right">Status</span>
                </div>
                <div className="divide-y divide-edge sm:divide-y-0">
                  {group.sets.map((set) => (
                    <div
                      key={set.id}
                      className={`grid grid-cols-[34px_1fr_auto] items-center gap-x-2 gap-y-1 rounded-lg px-2 py-2.5 sm:grid-cols-[40px_minmax(0,1fr)_90px_70px_72px_64px] sm:gap-3 sm:px-3 ${
                        set.isWarmup ? "bg-amber-400/[0.02]" : ""
                      }`}
                    >
                      <span className="font-mono text-[10px] tabular-nums text-faint">
                        {String(set.setNumber).padStart(2, "0")}
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-ink">
                        {formatWeight(set.weight)} kg{" "}
                        <span className="text-faint">×</span> {set.reps}
                      </span>
                      <span className="hidden text-right font-mono text-[11px] tabular-nums text-muted sm:block">
                        {formatNumber(set.weight * set.reps)} kg
                      </span>
                      <span className="text-right font-mono text-[11px] tabular-nums text-muted sm:text-center">
                        {formatRpe(set.rpe)}
                      </span>
                      <span className="hidden text-center sm:block">
                        <span
                          className={`font-mono text-[8px] uppercase tracking-wider ${
                            set.isWarmup ? "text-amber-300/80" : "text-faint"
                          }`}
                        >
                          {set.isWarmup ? "Warm-up" : "Working"}
                        </span>
                      </span>
                      <span className="flex justify-end">
                        {set.isPr ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-amber-200">
                            <Trophy className="h-2.5 w-2.5" />
                            PR
                          </span>
                        ) : (
                          <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                            Logged
                          </span>
                        )}
                      </span>
                      <span className="col-span-2 row-start-2 flex items-center gap-3 font-mono text-[9px] text-faint sm:hidden">
                        <span>{formatNumber(set.weight * set.reps)} kg vol</span>
                        <span>·</span>
                        <span>{set.isWarmup ? "Warm-up" : "Working set"}</span>
                        {set.isPr && <span className="text-amber-300">· PR</span>}
                      </span>
                    </div>
                  ))}
                </div>

                {group.sets.some((set) => set.isWarmup) && (
                  <p className="mt-2 flex items-center gap-1.5 px-2 font-mono text-[8px] uppercase tracking-wider text-faint">
                    <Info className="h-3 w-3" />
                    Warm-up sets are excluded from tonnage and best e1RM
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {session.groups.length === 0 && (
        <div className="card mt-5 px-6 py-14 text-center">
          <CalendarCheck className="mx-auto h-6 w-6 text-faint" />
          <p className="mt-3 text-sm font-medium text-ink">
            This session has no recorded sets
          </p>
          <p className="mt-1 text-xs text-faint">
            It may have been finished without working sets, or sets were removed.
          </p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-edge bg-panel-2 px-5 py-4">
        <p className="font-mono text-[9px] uppercase tracking-wider text-faint">
          <Clock className="mr-1.5 inline h-3 w-3" />
          {formatDuration(session.durationSeconds)} ·{" "}
          {formatTonnage(session.tonnage)} · {session.workingSets} working sets
        </p>
        <Link href="/history" className="btn-ghost h-9 text-xs">
          Back to history
        </Link>
      </div>
    </div>
  );
}

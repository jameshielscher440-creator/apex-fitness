"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Layers3,
  Loader2,
  TrendingUp,
  Trophy,
  Weight,
} from "lucide-react";
import { fetchExerciseProgress } from "@/app/actions";
import { toast } from "@/components/toast";
import { SectionHeader } from "@/components/ui/page-header";
import { VolumeBars } from "@/components/volume-bars";
import { MuscleChip } from "@/components/ui/muscle-chip";
import {
  HYPERTROPHY_LANDMARKS,
  MUSCLE_GROUPS,
  ZONE_META,
  getVolumeZone,
} from "@/lib/constants";
import type { ExerciseProgressData, VolumeWeek } from "@/lib/types";
import {
  cn,
  formatDateShort,
  formatNumber,
  formatTonnage,
} from "@/lib/utils";

type Metric = "e1rm" | "topWeight" | "volume";

const METRICS: Array<{
  key: Metric;
  label: string;
  short: string;
  unit: string;
}> = [
  { key: "e1rm", label: "Estimated 1RM", short: "e1RM", unit: "kg" },
  { key: "topWeight", label: "Top set weight", short: "Top set", unit: "kg" },
  { key: "volume", label: "Session volume", short: "Volume", unit: "kg" },
];

const chartTooltipStyle = {
  backgroundColor: "#15181f",
  border: "1px solid #343b48",
  borderRadius: 12,
  fontSize: 11,
  fontFamily: "var(--font-geist-mono)",
  color: "#f1f4f8",
  boxShadow: "0 18px 50px -18px rgba(0,0,0,0.8)",
};

export function AnalyticsDashboard({
  weeks,
  exercises,
  initialExerciseId,
  initialProgress,
}: {
  weeks: VolumeWeek[];
  exercises: Array<{
    id: string;
    name: string;
    muscleGroup: string;
    equipment: string;
  }>;
  initialExerciseId: string | null;
  initialProgress: ExerciseProgressData | null;
}) {
  const [weekKey, setWeekKey] = useState(
    () => weeks[weeks.length - 1]?.key ?? ""
  );
  const [exerciseId, setExerciseId] = useState(initialExerciseId ?? "");
  const [progress, setProgress] = useState(initialProgress);
  const [loading, setLoading] = useState(false);
  const [metric, setMetric] = useState<Metric>("e1rm");

  const selectedWeek =
    weeks.find((week) => week.key === weekKey) ?? weeks[weeks.length - 1];

  const trendData = useMemo(
    () =>
      weeks.map((week) => ({
        label: week.shortLabel,
        sets: week.totalSets,
        tonnage: week.tonnage,
        isCurrent: week.isCurrent,
      })),
    [weeks]
  );

  const zoneSummary = useMemo(() => {
    const groups: Record<string, string[]> = {
      under: [],
      mev: [],
      mav: [],
      high: [],
      mrv: [],
    };
    for (const muscle of MUSCLE_GROUPS) {
      const count = selectedWeek?.counts[muscle] ?? 0;
      groups[getVolumeZone(count)].push(muscle);
    }
    return groups;
  }, [selectedWeek]);

  const belowMev = zoneSummary.under;

  async function changeExercise(id: string) {
    if (!id || id === exerciseId) return;
    setExerciseId(id);
    setLoading(true);
    try {
      const data = await fetchExerciseProgress(id);
      setProgress(data);
    } catch {
      toast("Could not load that exercise's progress.", "error");
    } finally {
      setLoading(false);
    }
  }

  const activeMetric = METRICS.find((item) => item.key === metric) ?? METRICS[0];
  const chartData = useMemo(() => {
    if (!progress) return [];
    return progress.points.map((point) => ({
      label: point.label,
      value:
        metric === "e1rm"
          ? point.e1rm
          : metric === "topWeight"
            ? point.topWeight
            : point.volume,
    }));
  }, [metric, progress]);

  const recentPoints = progress ? [...progress.points].reverse().slice(0, 6) : [];

  return (
    <div>
      <div className="grid items-start gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="card p-5 sm:p-6">
          <SectionHeader
            title="Hard sets by muscle"
            description={
              selectedWeek
                ? `${selectedWeek.rangeLabel} · compared with weekly hypertrophy landmarks`
                : "Weekly volume by muscle group"
            }
            action={
              <span className="chip border-accent/20 bg-accent/[0.06] text-accent">
                <Layers3 className="h-3 w-3" />
                {selectedWeek?.totalSets ?? 0} sets
              </span>
            }
          />

          <div className="scrollbar-none -mx-1 mb-5 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {weeks.map((week) => (
              <button
                key={week.key}
                type="button"
                onClick={() => setWeekKey(week.key)}
                aria-pressed={week.key === weekKey}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 font-mono text-[9.5px] uppercase tracking-wider transition",
                  week.key === weekKey
                    ? "border-accent/35 bg-accent/[0.08] text-accent"
                    : "border-white/[0.06] text-faint hover:border-white/[0.14] hover:text-muted"
                )}
              >
                {week.isCurrent ? "This week" : week.shortLabel}
              </button>
            ))}
          </div>

          {selectedWeek && <VolumeBars week={selectedWeek} />}

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { key: "under", label: "Below MEV", count: zoneSummary.under.length },
              { key: "mev", label: "At MEV", count: zoneSummary.mev.length },
              { key: "mav", label: "In MAV", count: zoneSummary.mav.length },
              {
                key: "above",
                label: "Above MAV",
                count: zoneSummary.high.length + zoneSummary.mrv.length,
              },
            ].map((entry) => {
              const color =
                entry.key === "under"
                  ? ZONE_META.under.color
                  : entry.key === "mev"
                    ? ZONE_META.mev.color
                    : entry.key === "mav"
                      ? ZONE_META.mav.color
                      : ZONE_META.high.color;
              return (
                <div
                  key={entry.key}
                  className="rounded-xl border border-white/[0.055] bg-white/[0.018] px-3 py-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <p className="font-mono text-[8px] uppercase tracking-wider text-faint">
                      {entry.label}
                    </p>
                  </div>
                  <p className="mt-1.5 font-mono text-lg font-semibold leading-none tabular-nums text-ink">
                    {entry.count}
                    <span className="ml-1 text-[9px] font-normal uppercase text-faint">
                      muscles
                    </span>
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.05] bg-white/[0.015] p-3">
            <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent/60" />
            <p className="text-[10.5px] leading-relaxed text-faint">
              {belowMev.length > 0 ? (
                <>
                  <span className="text-muted">
                    {belowMev.length}{" "}
                    {belowMev.length === 1 ? "muscle is" : "muscles are"} below
                    MEV:
                  </span>{" "}
                  {belowMev.join(", ")}. Add sets next week if recovery allows.
                </>
              ) : (
                <>
                  <span className="text-muted">
                    Every muscle group is at or above MEV.
                  </span>{" "}
                  Prioritise sleep and protein; only add sets if performance is
                  still climbing. MEV {HYPERTROPHY_LANDMARKS.mev} · MAV{" "}
                  {HYPERTROPHY_LANDMARKS.mavLow}–{HYPERTROPHY_LANDMARKS.mavHigh}{" "}
                  · MRV {HYPERTROPHY_LANDMARKS.mrv}+.
                </>
              )}
            </p>
          </div>
        </section>

        <section className="card flex flex-col p-5 sm:p-6">
          <SectionHeader
            title="Weekly set trend"
            description="Total working sets across all muscle groups"
          />
          <div className="h-[178px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 8, right: 0, left: -22, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.05)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#697386", fontSize: 9, fontFamily: "var(--font-geist-mono)" }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  tick={{ fill: "#697386", fontSize: 9, fontFamily: "var(--font-geist-mono)" }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  contentStyle={chartTooltipStyle}
                  labelStyle={{ color: "#98a2b3", marginBottom: 4 }}
                />
                <Bar
                  dataKey="sets"
                  name="Hard sets"
                  fill="#22d3ee"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={34}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 space-y-2.5">
            {[
              {
                icon: CalendarCheck,
                label: "Sessions",
                value: String(selectedWeek?.sessions ?? 0),
              },
              {
                icon: Weight,
                label: "Tonnage",
                value: formatTonnage(selectedWeek?.tonnage ?? 0),
              },
              {
                icon: Trophy,
                label: "PR sets",
                value: String(selectedWeek?.prs ?? 0),
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center gap-2.5 rounded-lg border border-white/[0.05] bg-white/[0.018] px-3 py-2"
              >
                <row.icon className="h-3.5 w-3.5 text-white/25" />
                <span className="font-mono text-[9px] uppercase tracking-wider text-faint">
                  {row.label}
                </span>
                <span className="ml-auto font-mono text-[12px] tabular-nums text-ink">
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <p className="mt-auto pt-4 font-mono text-[8px] uppercase tracking-[0.14em] text-white/20">
            Selected week · {selectedWeek?.rangeLabel ?? "—"}
          </p>
        </section>
      </div>

      <section className="card mt-4 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
                Exercise progress
              </h2>
              {progress && <MuscleChip muscle={progress.muscleGroup} />}
              {loading && (
                <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-faint">
                  <Loader2 className="h-3 w-3 animate-spin" /> loading
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-faint">
              Estimated 1RM uses Epley: weight × (1 + reps ÷ 30). Warm-ups never
              count.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <select
                value={exerciseId}
                onChange={(event) => void changeExercise(event.target.value)}
                aria-label="Choose exercise"
                className="field h-10 w-full appearance-none pl-3 pr-9 text-xs sm:w-[260px]"
              >
                {exercises.length === 0 && (
                  <option value="">No logged exercises yet</option>
                )}
                {exercises.map((exercise) => (
                  <option key={exercise.id} value={exercise.id}>
                    {exercise.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/25" />
            </div>
            <div className="segmented shrink-0">
              {METRICS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMetric(item.key)}
                  aria-pressed={metric === item.key}
                  className={cn(
                    "segmented-item",
                    metric === item.key && "segmented-item-active"
                  )}
                >
                  {item.short}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!progress ? (
          <div className="mt-6 rounded-2xl border border-dashed border-white/[0.08] px-6 py-14 text-center">
            <BarChart3 className="mx-auto h-6 w-6 text-white/15" />
            <p className="mt-3 text-sm font-medium text-ink">
              No progress data yet
            </p>
            <p className="mt-1 text-xs text-faint">
              Complete a session with working sets and the charts will populate.
            </p>
          </div>
        ) : progress.points.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-white/[0.08] px-6 py-14 text-center">
            <p className="text-sm font-medium text-ink">
              No completed sets for {progress.exerciseName}
            </p>
            <p className="mt-1 text-xs text-faint">
              Log this movement to start tracking its trend.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  {
                    label: "Latest e1RM",
                    value: `${progress.latestE1rm} kg`,
                    detail: "most recent session",
                  },
                  {
                    label: "All-time best",
                    value: `${progress.allTimePr} kg`,
                    detail: "estimated 1RM",
                  },
                  {
                    label: "Change",
                    value:
                      progress.changePct == null
                        ? "—"
                        : `${progress.changePct > 0 ? "+" : ""}${progress.changePct}%`,
                    detail: "first → latest",
                    tone:
                      progress.changePct != null
                        ? progress.changePct >= 0
                          ? ("positive" as const)
                          : ("negative" as const)
                        : undefined,
                  },
                  {
                    label: "Sessions",
                    value: String(progress.totalSessions),
                    detail: "with working sets",
                  },
                ] as Array<{
                  label: string;
                  value: string;
                  detail: string;
                  tone?: "positive" | "negative";
                }>
              ).map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/[0.055] bg-white/[0.018] px-3 py-3"
                >
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                    {stat.label}
                  </p>
                  <p
                    className={cn(
                      "mt-1.5 font-mono text-lg font-semibold leading-none tabular-nums",
                      stat.tone === "negative"
                        ? "text-rose-300"
                        : stat.tone === "positive"
                          ? "text-emerald-300"
                          : "text-ink"
                    )}
                  >
                    {stat.value}
                  </p>
                  <p className="mt-1 font-mono text-[8px] uppercase tracking-wider text-faint">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 h-[300px] w-full rounded-xl border border-white/[0.045] bg-white/[0.012] p-2 pt-4 sm:p-4">
              {loading ? (
                <div className="flex h-full items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-wider text-faint">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading chart
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData}
                    margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.05)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      minTickGap={24}
                      tick={{
                        fill: "#697386",
                        fontSize: 9,
                        fontFamily: "var(--font-geist-mono)",
                      }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      domain={["auto", "auto"]}
                      tick={{
                        fill: "#697386",
                        fontSize: 9,
                        fontFamily: "var(--font-geist-mono)",
                      }}
                    />
                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      labelStyle={{ color: "#98a2b3", marginBottom: 4 }}
                      cursor={{ stroke: "rgba(34,211,238,0.25)", strokeWidth: 1 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      name={activeMetric.label}
                      stroke="#22d3ee"
                      strokeWidth={2}
                      fill="url(#progressFill)"
                      activeDot={{
                        r: 4,
                        fill: "#22d3ee",
                        stroke: "#061114",
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="mt-4">
              <div className="hidden grid-cols-[1fr_70px_1fr_90px_100px] gap-3 px-2 pb-2 sm:grid">
                <span className="table-label">Session</span>
                <span className="table-label text-center">Sets</span>
                <span className="table-label">Top set</span>
                <span className="table-label text-right">e1RM</span>
                <span className="table-label text-right">Volume</span>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {recentPoints.map((point) => (
                  <div
                    key={point.sessionId}
                    className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg px-2 py-2.5 sm:grid-cols-[1fr_70px_1fr_90px_100px] sm:gap-3"
                  >
                    <span className="font-mono text-[10.5px] text-muted">
                      {formatDateShort(point.date)}
                    </span>
                    <span className="hidden text-center font-mono text-[10.5px] tabular-nums text-faint sm:block">
                      {point.sets}
                    </span>
                    <span className="text-right font-mono text-[10.5px] tabular-nums text-muted sm:text-left">
                      {point.topWeight} kg × {point.topReps}
                    </span>
                    <span className="hidden text-right font-mono text-[10.5px] font-medium tabular-nums text-ink sm:block">
                      {point.e1rm} kg
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-faint sm:text-right">
                      {formatNumber(point.volume)} kg
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-4 flex items-center gap-1.5 border-t border-white/[0.05] pt-3 font-mono text-[8px] uppercase tracking-wider text-white/20">
              <CheckCircle2 className="h-3 w-3" />
              {progress.exerciseName} · {progress.muscleGroup} ·{" "}
              {progress.equipment}
              <span className="ml-auto hidden sm:inline">
                RPE range 6–10 in 0.5 steps
              </span>
            </p>
          </>
        )}
      </section>
    </div>
  );
}

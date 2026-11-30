"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  ChartNoAxesCombined,
  Droplets,
  Flame,
  Scale,
  Shield,
  Sparkles,
  Sun,
  Target,
  TrendingDown,
  Wheat,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "./app-provider";
import { PageHeader } from "./page-header";
import { WeighInSheet } from "./weigh-in-sheet";
import { CheckInModal } from "./check-in-modal";
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  Segmented,
  cn,
} from "./ui";
import {
  actualWeeklyRate,
  buildTdeeSeries,
  buildWeightSeries,
  computeDailyTrends,
  estimateCurrentTdee,
  goalProjection,
  loggingConsistency,
  MACRO_META,
  MICRO_META,
  previousTdee,
  projectionPoints,
  topContributors,
} from "@/lib/nutrition/nutrition";
import {
  daysSince,
  formatDate,
  getLastNDates,
  todayKey,
  yesterdayKey,
} from "@/lib/nutrition/dates";
import {
  formatKg,
  formatNumber,
  kgToDisplay,
  pct,
  signed,
} from "@/lib/nutrition/format";
import type { MicroKey } from "@/lib/nutrition/types";

const MICRO_ICONS: Record<string, LucideIcon> = {
  fiber: Wheat,
  sodium: Droplets,
  potassium: Zap,
  iron: Activity,
  calcium: Shield,
  vitaminD: Sun,
};

type Range = "7" | "14" | "21";

function thinTick(value: string): string {
  return formatDate(value, "MMM d");
}

function WeightTooltip({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean;
  payload?: Array<{ payload?: Record<string, unknown> }>;
  label?: string;
  unit: "kg" | "lb";
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as
    | { scale?: number | null; trend?: number | null; projected?: number | null }
    | undefined;
  if (!point) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-[#161a21]/95 p-3 shadow-2xl backdrop-blur">
      <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-zinc-600">
        {label ? formatDate(label, "EEE, MMM d") : ""}
      </p>
      <div className="mt-2 space-y-1">
        {point.scale != null ? (
          <div className="flex items-center justify-between gap-6 text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
              Scale
            </span>
            <span className="tabular font-medium text-zinc-200">
              {point.scale.toFixed(1)} {unit}
            </span>
          </div>
        ) : null}
        {point.trend != null ? (
          <div className="flex items-center justify-between gap-6 text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-300" />
              Trend
            </span>
            <span className="tabular font-medium text-zinc-100">
              {point.trend.toFixed(1)} {unit}
            </span>
          </div>
        ) : null}
        {point.projected != null ? (
          <div className="flex items-center justify-between gap-6 text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full border border-dashed border-zinc-400" />
              Projection
            </span>
            <span className="tabular font-medium text-zinc-400">
              {point.projected.toFixed(1)} {unit}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function TdeeTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload?: Record<string, unknown> }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as { tdee?: number; intake?: number } | undefined;
  if (!point) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-[#161a21]/95 p-3 shadow-2xl backdrop-blur">
      <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-zinc-600">
        {label ? formatDate(label, "EEE, MMM d") : ""}
      </p>
      <div className="mt-2 flex items-center justify-between gap-7 text-[11px]">
        <span className="flex items-center gap-1.5 text-zinc-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
          Expenditure
        </span>
        <span className="tabular font-medium text-zinc-100">
          {formatNumber(point.tdee ?? 0)} kcal
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-7 text-[11px]">
        <span className="flex items-center gap-1.5 text-zinc-500">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
          Intake
        </span>
        <span className="tabular text-zinc-300">{formatNumber(point.intake ?? 0)} kcal</span>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  accent: string;
}) {
  return (
    <Card className="relative overflow-hidden p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-zinc-600">{label}</p>
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.025]", accent)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="tabular mt-3 text-[24px] font-semibold leading-none tracking-[-0.04em] text-zinc-50">
        {value}
      </p>
      <p className="mt-2 truncate text-[10px] text-zinc-600">{detail}</p>
    </Card>
  );
}

export function TrendsPage() {
  const { state } = useApp();
  const [range, setRange] = useState<Range>("21");
  const [weighOpen, setWeighOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const unit = state.profile.unitPreference;
  const today = todayKey();
  const days = Number(range);
  const latestCheckIn = [...state.checkIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const checkInDue = !latestCheckIn || daysSince(latestCheckIn.date) >= 7;
  const trend = computeDailyTrends(state.weighIns);
  const latestTrend = trend.at(-1)?.trend ?? null;
  const tdee = estimateCurrentTdee(state);
  const priorTdee = previousTdee(state);
  const weeklyRate = actualWeeklyRate(state.weighIns);
  const projection = goalProjection(state.weighIns, state.profile);
  const lastSeven = getLastNDates(7, yesterdayKey());
  const consistency = loggingConsistency(state.entries, lastSeven);
  const rangeTrend = buildWeightSeries(state, days);
  const firstTrend = rangeTrend.find((point) => point.trend != null)?.trend;
  const weightChange = latestTrend != null && firstTrend != null ? latestTrend - firstTrend : 0;

  const weightData = useMemo(() => {
    const historic = buildWeightSeries(state, days);
    const forecast = projectionPoints(state.weighIns, state.profile, 14);
    const converted = historic.map((point, index) => ({
      date: point.date,
      scale: point.scale != null ? Number(kgToDisplay(point.scale, unit).toFixed(2)) : null,
      trend: point.trend != null ? Number(kgToDisplay(point.trend, unit).toFixed(2)) : null,
      projected:
        index === historic.length - 1 && point.trend != null
          ? Number(kgToDisplay(point.trend, unit).toFixed(2))
          : null,
    }));
    for (const point of forecast) {
      converted.push({
        date: point.date,
        scale: null,
        trend: null,
        projected: Number(kgToDisplay(point.projected, unit).toFixed(2)),
      });
    }
    return converted;
  }, [state, days, projection, unit]);

  const weightDomain = useMemo(() => {
    const values = weightData.flatMap((point) =>
      [point.scale, point.trend, point.projected].filter((value): value is number => value != null),
    );
    if (values.length === 0) return [0, 1];
    const min = Math.min(...values);
    const max = Math.max(...values);
    return [Math.floor((min - 0.5) * 10) / 10, Math.ceil((max + 0.4) * 10) / 10];
  }, [weightData]);

  const tdeeData = useMemo(() => {
    const points = buildTdeeSeries(state, Math.max(days, 14));
    return points.slice(-days);
  }, [state, days]);

  const contributors = useMemo(() => {
    const dates = getLastNDates(7, yesterdayKey());
    return {
      protein: topContributors(state.entries, dates, "protein", 5),
      calories: topContributors(state.entries, dates, "calories", 5),
    };
  }, [state.entries]);

  const micros = useMemo(
    () =>
      MICRO_META.map((meta) => {
        const loggedDates = getLastNDates(7, yesterdayKey());
        const loggedDays = loggedDates.filter((date) =>
          state.entries.some((entry) => entry.date === date),
        ).length;
        const total = loggedDates.reduce((sum, date) => {
          const dayEntries = state.entries.filter((entry) => entry.date === date);
          return (
            sum +
            dayEntries.reduce(
              (daySum, entry) => daySum + Number(entry.nutrients[meta.key as MicroKey] ?? 0),
              0,
            )
          );
        }, 0);
        const average = loggedDays > 0 ? total / loggedDays : 0;
        const target = state.targets[meta.key as keyof typeof state.targets] as number;
        return { ...meta, average, target, percent: pct(average, target) };
      }),
    [state.entries, state.targets],
  );

  const rateInUnit = unit === "lb" ? weeklyRate * 2.20462 : weeklyRate;
  const targetRateInUnit =
    ((state.profile.ratePct / 100) * (latestTrend ?? state.profile.goalWeightKg)) *
    (unit === "lb" ? 2.20462 : 1);

  return (
    <div>
      <PageHeader
        eyebrow={
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/80" />
            Analytics · trend over noise
            {checkInDue ? (
              <>
                <span className="h-3 w-px bg-white/10" />
                <span className="text-amber-200/60">Check-in ready</span>
              </>
            ) : null}
          </>
        }
        title="The trend is the signal."
        description="Scale weight bounces. Your energy expenditure doesn't need to. Here is the smoothed picture behind the plan."
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => setCheckInOpen(true)}>
              <Sparkles className="h-4 w-4 text-violet-300" />
              Weekly review
            </Button>
            <Button size="md" onClick={() => setWeighOpen(true)}>
              <Scale className="h-4 w-4" />
              Log weigh-in
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[10px] text-zinc-600">
          <Badge tone="muted">Modeled locally</Badge>
          <span>Rolling 7-day energy balance · updated with every weigh-in</span>
        </div>
        <Segmented
          size="sm"
          value={range}
          onChange={setRange}
          options={[
            { value: "7", label: "7D" },
            { value: "14", label: "14D" },
            { value: "21", label: "21D" },
          ]}
          className="w-[168px]"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Trend weight"
          value={latestTrend != null ? formatKg(latestTrend, unit) : "—"}
          detail={`${signed(unit === "lb" ? weightChange * 2.20462 : weightChange, 2)} ${unit} across ${days} days`}
          icon={TrendingDown}
          accent="text-violet-300"
        />
        <StatCard
          label="Estimated TDEE"
          value={`${formatNumber(tdee)} kcal`}
          detail={`${signed(tdee - priorTdee)} kcal vs prior estimate`}
          icon={Flame}
          accent="text-emerald-300"
        />
        <StatCard
          label="Weekly rate"
          value={`${signed(rateInUnit, 2)} ${unit}/wk`}
          detail={`Target ${signed(targetRateInUnit, 2)} ${unit} per week`}
          icon={ChartNoAxesCombined}
          accent="text-amber-300"
        />
        <StatCard
          label="Goal ETA"
          value={projection ? formatDate(projection.etaDate, "MMM d") : "—"}
          detail={
            projection
              ? `${formatKg(state.profile.goalWeightKg, unit)} goal · ~${Math.ceil(projection.weeks)} weeks`
              : "Set a goal weight in Coach"
          }
          icon={Target}
          accent="text-sky-300"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="overflow-hidden p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-300/15 bg-violet-300/[0.06] text-violet-300">
                  <Scale className="h-3.5 w-3.5" />
                </span>
                <h2 className="text-[13px] font-semibold text-zinc-100">Weight trend</h2>
              </div>
              <p className="mt-1 text-[10px] text-zinc-600">
                Scale dots are raw. The line is the exponential trend.
              </p>
            </div>
            <div className="text-right">
              <p className="tabular text-[22px] font-semibold leading-none tracking-[-0.04em] text-zinc-50">
                {latestTrend != null ? formatKg(latestTrend, unit) : "—"}
              </p>
              <p className="mt-1 text-[9px] text-zinc-600">
                {projection ? `${Math.ceil(projection.weeks)} wk to goal` : "trend weight"}
              </p>
            </div>
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weightData} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.045)" strokeDasharray="2 5" />
                <XAxis
                  dataKey="date"
                  tickFormatter={thinTick}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                  tick={{ fontSize: 10 }}
                />
                <YAxis
                  domain={weightDomain}
                  tickLine={false}
                  axisLine={false}
                  width={42}
                  tick={{ fontSize: 10 }}
                  tickFormatter={(value: number) => value.toFixed(0)}
                />
                <Tooltip
                  content={<WeightTooltip unit={unit} />}
                  cursor={{ stroke: "rgba(255,255,255,0.08)", strokeDasharray: "3 3" }}
                />
                <Line
                  type="linear"
                  dataKey="scale"
                  name="Scale"
                  stroke="#5d6673"
                  strokeWidth={0}
                  dot={{ r: 2.8, fill: "#6b7482", strokeWidth: 0 }}
                  activeDot={{ r: 4, fill: "#a1a1aa", stroke: "#15181e", strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="trend"
                  name="Trend weight"
                  stroke="#b7a4ff"
                  strokeWidth={2.3}
                  dot={false}
                  activeDot={{ r: 4, fill: "#c4b5fd", stroke: "#15181e", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="projected"
                  name="Projection"
                  stroke="#737d8e"
                  strokeWidth={1.5}
                  strokeDasharray="4 5"
                  dot={false}
                  activeDot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-white/[0.055] pt-3">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                Scale
              </span>
              <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
                <span className="h-[2px] w-4 rounded-full bg-violet-300" />
                Trend
              </span>
              <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
                <span className="h-px w-4 border-t border-dashed border-zinc-500" />
                Projection
              </span>
            </div>
            {projection ? (
              <span className="text-[9px] text-zinc-600">
                Goal {formatKg(state.profile.goalWeightKg, unit)} ·{" "}
                {formatDate(projection.etaDate, "MMM d, yyyy")}
              </span>
            ) : null}
          </div>
        </Card>

        <Card className="overflow-hidden p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300/15 bg-emerald-300/[0.06] text-emerald-300">
                  <Flame className="h-3.5 w-3.5" />
                </span>
                <h2 className="text-[13px] font-semibold text-zinc-100">Estimated expenditure</h2>
              </div>
              <p className="mt-1 text-[10px] text-zinc-600">
                Energy balance from intake and the direction of trend weight.
              </p>
            </div>
            <div className="text-right">
              <p className="tabular text-[22px] font-semibold leading-none tracking-[-0.04em] text-emerald-200">
                {formatNumber(tdee)}
              </p>
              <p className="mt-1 text-[9px] text-zinc-600">kcal/day</p>
            </div>
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tdeeData} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="tdee-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.045)" strokeDasharray="2 5" />
                <XAxis
                  dataKey="date"
                  tickFormatter={thinTick}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                  tick={{ fontSize: 10 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={42}
                  tick={{ fontSize: 10 }}
                  tickFormatter={(value: number) => `${Math.round(value / 100) / 10}k`}
                  domain={["dataMin - 120", "dataMax + 120"]}
                />
                <Tooltip
                  content={<TdeeTooltip />}
                  cursor={{ stroke: "rgba(255,255,255,0.08)", strokeDasharray: "3 3" }}
                />
                <ReferenceLine
                  y={state.targets.calories}
                  stroke="rgba(251,191,36,0.32)"
                  strokeDasharray="3 4"
                />
                <Area
                  type="monotone"
                  dataKey="tdee"
                  name="Estimated TDEE"
                  stroke="#34d399"
                  strokeWidth={2}
                  fill="url(#tdee-gradient)"
                  dot={false}
                  activeDot={{ r: 3.5, fill: "#6ee7b7", stroke: "#15181e", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="intake"
                  name="Average intake"
                  stroke="#fbbf24"
                  strokeWidth={1.3}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-white/[0.055] pt-3">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                Expenditure
              </span>
              <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
                <span className="h-px w-4 border-t border-dashed border-amber-300/70" />
                Avg intake
              </span>
              <span className="flex items-center gap-1.5 text-[9px] text-zinc-600">
                <span className="h-px w-4 border-t border-dashed border-amber-300/30" />
                Target
              </span>
            </div>
            <span className="text-[9px] text-zinc-600">
              {signed(tdee - state.targets.calories)} kcal balance
            </span>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.18fr_0.82fr]">
        <Card className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[13px] font-semibold text-zinc-100">Micro coverage</h2>
              <p className="mt-1 text-[10px] text-zinc-600">
                7-day average vs daily target · {Math.round(consistency)}% logging consistency
              </p>
            </div>
            <Badge tone="muted">Last 7 days</Badge>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {micros.map((micro) => {
              const Icon = MICRO_ICONS[micro.key] ?? Wheat;
              return (
                <div
                  key={micro.key}
                  className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                      <Icon className="h-3 w-3" style={{ color: micro.color }} />
                      {micro.label}
                    </span>
                    <span className="tabular text-[10px] font-medium text-zinc-300">
                      {Math.round(micro.percent)}%
                    </span>
                  </div>
                  <p className="tabular mt-2 text-[15px] font-medium text-zinc-200">
                    {formatNumber(micro.average, micro.average < 10 ? 1 : 0)}
                    <span className="ml-0.5 text-[9px] font-normal text-zinc-600">
                      {micro.unit}
                    </span>
                  </p>
                  <div className="mt-2">
                    <ProgressBar
                      value={micro.average}
                      target={micro.target}
                      color={micro.color}
                      height="h-[3px]"
                    />
                  </div>
                  <p className="mt-1.5 text-[8px] text-zinc-700">
                    target {formatNumber(micro.target, 0)}
                    {micro.unit}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[9px] leading-relaxed text-zinc-700">
            Sodium is a reference ceiling, not a score. Quick-add entries carry macros but not
            micronutrients, so coverage can read low when eating out.
          </p>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <ContributorCard
            title="Top protein sources"
            data={contributors.protein}
            suffix="g"
            color={MACRO_META.protein.color}
          />
          <ContributorCard
            title="Top calorie sources"
            data={contributors.calories}
            suffix=" kcal"
            color={MACRO_META.calories.color}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.055] bg-white/[0.018] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-violet-300/70" />
          <p className="max-w-xl text-[10px] leading-relaxed text-zinc-500">
            <span className="text-zinc-300">How the model works:</span> expenditure = average intake
            − trend-weight change × 7,700 kcal/kg. The estimate is stabilized against last week so
            water weight doesn&apos;t cause overcorrection.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCheckInOpen(true)}
          className="flex items-center gap-1.5 text-[10px] font-medium text-violet-200/80 transition hover:text-violet-100"
        >
          Recalibrate
          <ArrowUpRight className="h-3 w-3" />
        </button>
      </div>

      <WeighInSheet open={weighOpen} onClose={() => setWeighOpen(false)} date={today} />
      <CheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </div>
  );
}

function ContributorCard({
  title,
  data,
  suffix,
  color,
}: {
  title: string;
  data: Array<{ name: string; value: number }>;
  suffix: string;
  color: string;
}) {
  const { state } = useApp();
  const max = Math.max(data[0]?.value ?? 1, 1);
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[12px] font-semibold text-zinc-200">{title}</h2>
        <span className="text-[9px] uppercase tracking-[0.1em] text-zinc-700">7d</span>
      </div>
      {data.length > 0 ? (
        <div className="mt-3.5 space-y-2.5">
          {data.map((item, index) => {
            const food = state.foods.find((candidate) => candidate.name === item.name);
            return (
              <div key={`${item.name}-${index}`} className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.055] bg-white/[0.025] text-[11px]">
                  {food?.emoji ?? "✦"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[10px] text-zinc-400">{item.name}</p>
                    <p className="tabular shrink-0 text-[10px] text-zinc-500">
                      {formatNumber(item.value)}
                      {suffix}
                    </p>
                  </div>
                  <div className="mt-1">
                    <ProgressBar
                      value={item.value}
                      target={max}
                      color={color}
                      height="h-[2px]"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-[10px] text-zinc-600">Once you log meals, leaders appear here.</p>
      )}
    </Card>
  );
}

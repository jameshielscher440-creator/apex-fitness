"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  Scale,
  Sparkles,
  Target,
  TrendingDown,
  Utensils,
} from "lucide-react";
import { useApp } from "./app-provider";
import { Badge, Button, Field, Modal, cn } from "./ui";
import { buildCheckInPreview, MACRO_META, MEAL_META } from "@/lib/nutrition/nutrition";
import { formatDate } from "@/lib/nutrition/dates";
import { formatKg, formatNumber, kgToDisplay, signed } from "@/lib/nutrition/format";
import type { CheckInPreview, CoachingMode, Targets } from "@/lib/nutrition/types";
import { COACHING_MODES } from "@/lib/nutrition/constants";

const STEPS = [
  { label: "Review", icon: Utensils },
  { label: "Energy", icon: Flame },
  { label: "Adjust", icon: Target },
];

const MODE_LABELS: Record<CoachingMode, string> = {
  coached: "Coached",
  collaborative: "Collaborative",
  manual: "Manual",
};

function Stat({
  label,
  value,
  detail,
  accent = "text-zinc-100",
}: {
  label: string;
  value: string;
  detail?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.018] p-3">
      <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-zinc-600">{label}</p>
      <p className={cn("tabular mt-1.5 text-[16px] font-semibold tracking-[-0.02em]", accent)}>{value}</p>
      {detail ? <p className="mt-0.5 text-[9px] text-zinc-600">{detail}</p> : null}
    </div>
  );
}

function MacroComparison({
  label,
  current,
  next,
  color,
  unit = "g",
}: {
  label: string;
  current: number;
  next: number;
  color: string;
  unit?: string;
}) {
  const delta = next - current;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/[0.055] bg-white/[0.018] px-3 py-2.5">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="min-w-0 flex-1 text-[11px] text-zinc-400">{label}</span>
      <span className="tabular text-[11px] text-zinc-500">
        {formatNumber(current)}
        {unit}
      </span>
      <ArrowRight className="h-3 w-3 text-zinc-700" />
      <span className="tabular w-12 text-right text-[12px] font-medium text-zinc-200">
        {formatNumber(next)}
        {unit}
      </span>
      <span
        className={cn(
          "tabular w-11 text-right text-[9px]",
          delta === 0 ? "text-zinc-700" : "text-violet-300/70",
        )}
      >
        {delta === 0 ? "—" : signed(delta)}
      </span>
    </div>
  );
}

function ReviewStep({
  preview,
  currentCalories,
}: {
  preview: CheckInPreview;
  currentCalories: number;
}) {
  const { state } = useApp();
  const unit = state.profile.unitPreference;
  const max = Math.max(
    ...preview.lastSevenCalories.map((day) => day.calories),
    currentCalories,
    1,
  ) * 1.12;
  const overDays = preview.lastSevenCalories.filter(
    (day) => day.entryCount > 0 && day.calories > currentCalories,
  ).length;
  const weightDelta = preview.trendEnd - preview.trendStart;

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[20px] font-semibold tracking-[-0.035em] text-zinc-50">
            {preview.daysLogged} of 7 days logged.
          </h3>
          <Badge tone="emerald">
            <Check className="h-2.5 w-2.5" />
            Consistent
          </Badge>
        </div>
        <p className="mt-1.5 max-w-lg text-[12px] leading-relaxed text-zinc-500">
          {formatDate(preview.windowStart, "MMM d")} – {formatDate(preview.windowEnd, "MMM d")}. We&apos;re
          comparing your daily intake against the direction of your trend weight — not any single
          weigh-in.
        </p>
      </div>

      <div className="rounded-2xl border border-white/[0.065] bg-[#101318]/60 p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
            Daily energy
          </p>
          <div className="flex items-center gap-3 text-[9px] text-zinc-600">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-2.5 rounded-sm bg-violet-400/70" />
              Intake
            </span>
            <span className="flex items-center gap-1">
              <span className="h-px w-3 border-t border-dashed border-zinc-500" />
              Target
            </span>
          </div>
        </div>
        <div className="relative flex h-28 items-end gap-2 border-b border-white/[0.055] pb-0.5">
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-zinc-500/35"
            style={{ bottom: `${Math.min(94, (currentCalories / max) * 100)}%` }}
          />
          {preview.lastSevenCalories.map((day) => {
            const hasLog = day.entryCount > 0;
            const height = hasLog ? Math.max(4, (day.calories / max) * 100) : 2;
            return (
              <div key={day.date} className="relative z-20 flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[8px] tabular text-zinc-600">
                  {hasLog ? formatNumber(day.calories) : "—"}
                </span>
                <div
                  className={cn(
                    "w-full max-w-[28px] rounded-t-md transition-all",
                    hasLog ? "bg-gradient-to-t from-violet-500/35 to-violet-300/75" : "bg-white/[0.055]",
                  )}
                  style={{ height: `${height}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex gap-2">
          {preview.lastSevenCalories.map((day) => (
            <span key={day.date} className="flex-1 text-center text-[8px] uppercase text-zinc-700">
              {formatDate(day.date, "EEEEE")}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label="Avg intake"
          value={`${formatNumber(preview.avgCalories)} kcal`}
          detail={`${signed(preview.avgCalories - currentCalories)} vs target`}
        />
        <Stat
          label="Avg protein"
          value={`${formatNumber(preview.avgProtein)} g`}
          detail={preview.avgProtein >= 140 ? "Strong coverage" : "Building consistency"}
          accent="text-emerald-200"
        />
        <Stat
          label="Trend weight"
          value={`${signed(kgToDisplay(weightDelta, unit), 2)} ${unit}`}
          detail={`→ ${formatKg(preview.trendEnd, unit)}`}
          accent="text-violet-200"
        />
        <Stat
          label="Above target"
          value={`${overDays} ${overDays === 1 ? "day" : "days"}`}
          detail="No judgment — just data"
        />
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-white/[0.055] bg-white/[0.018] p-3.5">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-300/80" />
        <p className="text-[11px] leading-relaxed text-zinc-500">
          <span className="font-medium text-zinc-300">The signal:</span> your trend{" "}
          {weightDelta < 0 ? "moved down" : weightDelta > 0 ? "moved up" : "held steady"} by{" "}
          {formatNumber(Math.abs(kgToDisplay(weightDelta, unit)), 2)} {unit} this week. That direction
          — combined with intake —
          is what tells us how much energy your body is actually using.
        </p>
      </div>
    </div>
  );
}

function EnergyStep({ preview }: { preview: CheckInPreview }) {
  const { state } = useApp();
  const unit = state.profile.unitPreference;
  const tdeeDelta = preview.estimatedTdee - preview.previousTdee;
  const trendAdjustment = preview.rawTdee - preview.avgCalories;
  const weightDelta = preview.trendEnd - preview.trendStart;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-[20px] font-semibold tracking-[-0.035em] text-zinc-50">
          Your true daily burn.
        </h3>
        <p className="mt-1.5 max-w-lg text-[12px] leading-relaxed text-zinc-500">
          Your intake, adjusted for the energy represented by your trend-weight change, leaves an
          expenditure estimate. It is stabilized against the prior week to keep one noisy weigh-in
          from rewriting your plan.
        </p>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-emerald-300/12 bg-gradient-to-br from-emerald-400/[0.07] to-transparent p-5">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300/15 bg-emerald-300/[0.07] text-emerald-200">
              <Flame className="h-3.5 w-3.5" />
            </span>
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-emerald-200/60">
              Estimated expenditure
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
            <p className="tabular text-[48px] font-semibold leading-none tracking-[-0.06em] text-zinc-50">
              {formatNumber(preview.estimatedTdee)}
            </p>
            <p className="mb-1 text-[12px] text-zinc-500">kcal / day</p>
            <span
              className={cn(
                "mb-1.5 rounded-full border px-2 py-0.5 text-[9px] font-medium",
                tdeeDelta >= 0
                  ? "border-emerald-300/15 bg-emerald-300/[0.06] text-emerald-200/70"
                  : "border-white/[0.07] bg-white/[0.025] text-zinc-500",
              )}
            >
              {signed(tdeeDelta)} vs prior
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-zinc-500">
            <Scale className="h-3 w-3" />
            {weightDelta < 0 ? "Trend down" : weightDelta > 0 ? "Trend up" : "Trend stable"}{" "}
            {formatNumber(Math.abs(kgToDisplay(weightDelta, unit)), 2)} {unit} over 7 days
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.065] bg-[#0f1216]/70 p-4">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
          The energy balance
        </p>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
          <div className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3">
            <p className="text-[9px] text-zinc-600">Energy in</p>
            <p className="tabular mt-1 text-[15px] font-medium text-zinc-200">
              {formatNumber(preview.avgCalories)}
            </p>
            <p className="text-[8px] text-zinc-700">7-day avg intake</p>
          </div>
          <span className="hidden justify-center text-zinc-700 sm:flex">+</span>
          <div className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3">
            <p className="text-[9px] text-zinc-600">Trend adjustment</p>
            <p className="tabular mt-1 text-[15px] font-medium text-violet-200/90">
              {signed(trendAdjustment)}
            </p>
            <p className="text-[8px] text-zinc-700">from trend-weight change</p>
          </div>
          <span className="hidden justify-center text-zinc-700 sm:flex">=</span>
          <div className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3">
            <p className="text-[9px] text-zinc-600">Raw burn</p>
            <p className="tabular mt-1 text-[15px] font-medium text-zinc-200">
              {formatNumber(preview.rawTdee)}
            </p>
            <p className="text-[8px] text-zinc-700">kcal / day</p>
          </div>
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-zinc-600">
          Stabilized with your prior estimate:{" "}
          <span className="text-zinc-400">{formatNumber(preview.previousTdee)}</span> →{" "}
          <span className="text-emerald-200/80">{formatNumber(preview.estimatedTdee)} kcal</span>. A
          smooth model beats a reactive one.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Previous estimate"
          value={`${formatNumber(preview.previousTdee)} kcal`}
          detail="Last check-in"
        />
        <Stat
          label="Model window"
          value={`${preview.daysLogged} days`}
          detail="7-day energy balance"
          accent="text-emerald-200"
        />
      </div>
    </div>
  );
}

function TargetRow({
  targets,
  previous,
  calorieDelta,
}: {
  targets: Targets;
  previous: Targets;
  calorieDelta: number;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
        <span className="flex items-center gap-2 text-[11px] text-zinc-400">
          <Flame className="h-3.5 w-3.5 text-violet-300/70" />
          Calories
        </span>
        <span className="tabular text-[11px] text-zinc-500">
          {formatNumber(previous.calories)}
        </span>
        <ArrowRight className="h-3 w-3 text-zinc-700" />
        <span className="tabular w-[58px] text-right text-[13px] font-semibold text-zinc-100">
          {formatNumber(targets.calories)}
        </span>
        <span className="tabular w-12 text-right text-[9px] text-violet-300/70">
          {calorieDelta === 0 ? "—" : signed(calorieDelta)}
        </span>
      </div>
      <MacroComparison
        label="Protein"
        current={previous.protein}
        next={targets.protein}
        color={MACRO_META.protein.color}
      />
      <MacroComparison
        label="Carbs"
        current={previous.carbs}
        next={targets.carbs}
        color={MACRO_META.carbs.color}
      />
      <MacroComparison
        label="Fat"
        current={previous.fat}
        next={targets.fat}
        color={MACRO_META.fat.color}
      />
      <MacroComparison
        label="Fiber"
        current={previous.fiber}
        next={targets.fiber}
        color={MACRO_META.fiber.color}
      />
    </div>
  );
}

function AdjustStep({
  preview,
  mode,
  note,
  onNoteChange,
}: {
  preview: CheckInPreview;
  mode: CoachingMode;
  note: string;
  onNoteChange: (value: string) => void;
}) {
  const profile = useApp().state.profile;
  const unit = profile.unitPreference;
  const targetDelta = preview.recommendedTargets.calories - preview.previousTargets.calories;
  const modeCopy = COACHING_MODES.find((item) => item.value === mode);
  const expectedWeekly = kgToDisplay((profile.ratePct / 100) * preview.trendEnd, unit);
  const isManual = mode === "manual";

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[20px] font-semibold tracking-[-0.035em] text-zinc-50">
            {isManual ? "Your weekly snapshot." : "Next week's plan."}
          </h3>
          <Badge tone="violet">
            <Sparkles className="h-2.5 w-2.5" />
            {MODE_LABELS[mode]}
          </Badge>
        </div>
        <p className="mt-1.5 max-w-lg text-[12px] leading-relaxed text-zinc-500">
          {isManual
            ? "Manual mode keeps your current targets. The recommendation below is here for reference, and nothing is applied automatically."
            : `We recalibrated your targets around ${formatNumber(preview.estimatedTdee)} kcal expenditure and your ${profile.ratePct < 0 ? "cut" : profile.ratePct > 0 ? "gain" : "maintenance"} rate.`}
        </p>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-[#0f1216]/65 p-4">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
              Recommended targets
            </p>
            <p className="mt-1 text-[10px] text-zinc-600">
              {targetDelta === 0
                ? "Holding steady"
                : `${signed(targetDelta)} kcal vs this week`}
            </p>
          </div>
          <div className="text-right">
            <p className="tabular text-[26px] font-semibold leading-none tracking-[-0.045em] text-zinc-50">
              {formatNumber(preview.recommendedTargets.calories)}
            </p>
            <p className="text-[8px] uppercase tracking-[0.12em] text-zinc-600">kcal target</p>
          </div>
        </div>
        <TargetRow
          targets={preview.recommendedTargets}
          previous={preview.previousTargets}
          calorieDelta={targetDelta}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Expected pace"
          value={`${signed(expectedWeekly, 2)} ${unit}/wk`}
          detail={`${Math.abs(profile.ratePct).toFixed(2)}% of bodyweight`}
          accent="text-violet-200"
        />
        <Stat
          label="Goal weight"
          value={formatKg(profile.goalWeightKg, unit)}
          detail="Projection appears in Trends"
        />
      </div>

      <div className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3.5">
        <div className="flex items-start gap-2.5">
          <Activity className="mt-0.5 h-4 w-4 shrink-0 text-violet-300/75" />
          <div>
            <p className="text-[11px] font-medium text-zinc-300">{modeCopy?.label ?? MODE_LABELS[mode]} mode</p>
            <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{modeCopy?.detail}</p>
          </div>
        </div>
      </div>

      <Field label="Check-in note" hint="optional">
        <textarea
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
          rows={2}
          maxLength={280}
          placeholder="How did the week feel? Worth remembering for your next review."
          className="input resize-none leading-relaxed"
        />
      </Field>
    </div>
  );
}

export function CheckInModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, completeCheckIn, toast } = useApp();
  const [step, setStep] = useState(0);
  const [note, setNote] = useState("");
  const preview = useMemo(() => buildCheckInPreview(state), [state]);
  const mode = state.profile.mode;
  const canCalculate = preview.daysLogged >= 4;

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setNote("");
  }, [open]);

  function finish(applyTargets: boolean) {
    const trulyApply = applyTargets && mode !== "manual";
    completeCheckIn(preview, trulyApply, note.trim(), mode);
    if (trulyApply) {
      toast(
        "Targets recalibrated",
        `${preview.recommendedTargets.calories} kcal/day · P ${preview.recommendedTargets.protein} · C ${preview.recommendedTargets.carbs} · F ${preview.recommendedTargets.fat}`,
      );
    } else {
      toast(
        "Check-in saved",
        mode === "manual"
          ? "Your manual targets are unchanged."
          : "Targets kept unchanged. The data is stored for your history.",
      );
    }
    onClose();
  }

  const footer = (
    <div>
      {step === 2 ? (
        <>
          <div className="flex items-center gap-2">
            {step > 0 ? (
              <Button variant="ghost" size="md" onClick={() => setStep((value) => value - 1)}>
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            ) : null}
            <Button
              className="ml-auto w-full sm:w-auto"
              size="lg"
              onClick={() => finish(true)}
              disabled={!canCalculate}
            >
              {mode === "manual" ? "Save check-in" : "Apply updated targets"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
          {mode !== "manual" && canCalculate ? (
            <button
              type="button"
              onClick={() => finish(false)}
              className="mt-2 w-full text-center text-[10px] font-medium text-zinc-600 transition hover:text-zinc-300"
            >
              Keep current targets and save the review
            </button>
          ) : null}
        </>
      ) : (
        <div className="flex items-center gap-2">
          {step > 0 ? (
            <Button variant="ghost" size="md" onClick={() => setStep((value) => value - 1)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          ) : null}
          <Button
            className="ml-auto w-full sm:w-auto"
            size="lg"
            onClick={() => setStep((value) => value + 1)}
            disabled={!canCalculate}
          >
            {step === 0 ? "Review energy burn" : "See adjusted targets"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Weekly check-in"
      subtitle={`${formatDate(preview.windowStart, "MMM d")} – ${formatDate(preview.windowEnd, "MMM d")} · ${MODE_LABELS[mode]} mode`}
      size="lg"
      footer={footer}
    >
      <div className="mb-5 grid grid-cols-3 gap-2">
        {STEPS.map((item, index) => {
          const Icon = item.icon;
          const active = step === index;
          const complete = step > index;
          return (
            <div key={item.label} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-medium transition",
                  active
                    ? "border-violet-300/30 bg-violet-300/15 text-violet-200"
                    : complete
                      ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-200"
                      : "border-white/[0.075] bg-white/[0.02] text-zinc-600",
                )}
              >
                {complete ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
              </span>
              <span
                className={cn(
                  "text-[10px] font-medium transition",
                  active ? "text-zinc-200" : complete ? "text-emerald-200/60" : "text-zinc-600",
                )}
              >
                {item.label}
              </span>
              {index < STEPS.length - 1 ? <span className="hidden h-px flex-1 bg-white/[0.06] sm:block" /> : null}
            </div>
          );
        })}
      </div>

      {!canCalculate ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.08] px-6 py-10 text-center">
          <TrendingDown className="h-6 w-6 text-zinc-600" />
          <p className="mt-3 text-sm font-medium text-zinc-300">A little more signal needed</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-zinc-600">
            Log at least four complete days of food and weigh-ins. The model uses rolling energy
            balance, so it needs a few data points to be useful.
          </p>
        </div>
      ) : step === 0 ? (
        <ReviewStep preview={preview} currentCalories={state.targets.calories} />
      ) : step === 1 ? (
        <EnergyStep preview={preview} />
      ) : (
        <AdjustStep preview={preview} mode={mode} note={note} onNoteChange={setNote} />
      )}
    </Modal>
  );
}

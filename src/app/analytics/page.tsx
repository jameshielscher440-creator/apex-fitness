"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  CalendarCheck,
  Info,
  Layers3,
  Trophy,
  Weight,
} from "lucide-react";
import Link from "next/link";
import { useApex } from "@/components/apex-provider";
import {
  getAnalyticsPageDataFromState,
} from "@/lib/apex/selectors";
import { formatNumber, formatTonnage } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { AnalyticsDashboard } from "@/components/analytics-dashboard";
import { ProgressionAdvisor } from "@/components/progression-advisor";

function AnalyticsContent() {
  const searchParams = useSearchParams();
  const exercise = searchParams.get("exercise");
  const { state } = useApex();
  const data = getAnalyticsPageDataFromState(state);

  let initialExerciseId = data.initialExerciseId;
  if (exercise && data.exercises.some((item) => item.id === exercise)) {
    initialExerciseId = exercise;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Evidence-based tracking"
        title="Volume & progress"
        description="Hard sets per muscle against MEV, MAV, and MRV landmarks, plus estimated 1RM, top-set load, and session volume for every lift you train."
        actions={
          <Link href="/history" className="btn-secondary h-10 text-xs">
            Session history
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Hard sets logged"
          value={formatNumber(data.summary.totalHardSets)}
          detail="warm-ups excluded"
          icon={Layers3}
          accent
        />
        <StatCard
          label="Lifetime tonnage"
          value={formatTonnage(data.summary.totalTonnage)}
          detail="working volume"
          icon={Weight}
        />
        <StatCard
          label="Completed sessions"
          value={data.summary.totalSessions}
          detail="all programs"
          icon={CalendarCheck}
        />
        <StatCard
          label="PR sets"
          value={data.summary.totalPrs}
          detail="new estimated 1RMs"
          icon={Trophy}
        />
      </div>

      <ProgressionAdvisor exerciseId={initialExerciseId} />

      <AnalyticsDashboard
        weeks={data.weeks}
        exercises={data.exercises}
        initialExerciseId={initialExerciseId}
      />

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-white/[0.055] bg-white/[0.015] px-4 py-3.5">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent/50" />
        <p className="max-w-4xl text-[10.5px] leading-relaxed text-faint">
          Volume landmarks are population heuristics: MEV ≈ 6–8 hard sets per
          muscle per week, MAV ≈ 12–18, MRV ≈ 20+. Individual recovery varies
          with training age, sleep, stress, and exercise selection. A set counts
          only when it is within roughly three reps of failure and is not marked
          as a warm-up. Estimated 1RM uses the Epley formula and is most useful
          for tracking direction, not absolute ability.
        </p>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-faint">Loading analytics…</div>}>
      <AnalyticsContent />
    </Suspense>
  );
}

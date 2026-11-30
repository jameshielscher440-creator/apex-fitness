import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Dumbbell, Salad, Trophy, Weight } from "lucide-react";
import { getDashboardData } from "@/lib/data";
import { formatNumber, formatTonnage } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { NutritionReadiness } from "@/components/overview/nutrition-readiness";
import { BackupRestore } from "@/components/backup-restore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview / Readiness",
};

export default async function OverviewPage() {
  const data = await getDashboardData();

  return (
    <div>
      <PageHeader
        eyebrow="Combined readiness"
        title="Training meets fuel"
        description="Weekly training volume vs. calorie & protein adherence and trend-weight rate. Adherence-neutral; no punishment or compensation."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="btn-secondary h-10 text-xs"><Dumbbell className="h-3.5 w-3.5" />Training</Link>
            <Link href="/nutrition" className="btn-primary h-10 text-xs"><Salad className="h-3.5 w-3.5" />Nutrition</Link>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Sessions this week" value={data.weekStats.sessions} detail={`${data.allTime.sessions} all time`} icon={Dumbbell} accent />
        <StatCard label="Weekly hard sets" value={data.volumeWeek.totalSets} detail="Warm-ups excluded" icon={Trophy} />
        <StatCard label="Tonnage this week" value={formatTonnage(data.weekStats.tonnage)} detail="Working volume" icon={Weight} />
        <StatCard label="PR sets" value={data.weekStats.prs} detail={`${data.allTime.prs} all time`} icon={Trophy} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <section className="card p-5 sm:p-6">
          <p className="eyebrow">Training</p>
          <h3 className="mt-1 text-[13px] font-semibold text-ink">Weekly snapshot</h3>
          <div className="mt-4 space-y-2.5">
            <Row label="Sessions" value={`${data.weekStats.sessions}`} />
            <Row label="Hard sets" value={`${data.weekStats.workingSets}`} />
            <Row label="Tonnage" value={formatTonnage(data.weekStats.tonnage)} />
            <Row label="PRs" value={`${data.weekStats.prs}`} />
            <Row label="Active split" value={data.activeProgram?.name ?? "—"} />
          </div>
          {data.nextWorkout ? (
            <Link href={`/programs/${data.activeProgram?.id ?? ""}`} className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent-soft">
              Next: {data.nextWorkout.name} <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null}
        </section>

        <NutritionReadiness />
      </div>

      <BackupRestore />

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/analytics" className="btn-secondary h-10 text-xs">Volume & strength</Link>
        <Link href="/nutrition/trends" className="btn-secondary h-10 text-xs">Trend & energy</Link>
        <Link href="/nutrition/coach" className="btn-secondary h-10 text-xs">Weekly check-in</Link>
      </div>

      <p className="mt-4 font-mono text-[10px] text-faint">
        Combined snapshot · training volume vs. nutrition adherence · {formatNumber(data.volumeWeek.totalSets)} hard sets this week
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5 last:border-b-0">
      <span className="text-[11px] text-muted">{label}</span>
      <span className="font-mono text-xs font-medium tabular-nums text-ink">{value}</span>
    </div>
  );
}

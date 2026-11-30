import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarCheck,
  Clock,
  Layers3,
  Timer,
  Trophy,
  Weight,
} from "lucide-react";
import { getHistoryPageData } from "@/lib/data";
import { formatDuration, formatNumber, formatTonnage } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { HistoryBrowser } from "@/components/history-browser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "History",
};

export default async function HistoryPage() {
  const { sessions, stats } = await getHistoryPageData();

  return (
    <div>
      <PageHeader
        eyebrow="Training log"
        title="Session history"
        description="Every completed session, with duration, tonnage, working sets, and the PRs that came with it. Tap any session for the full set-by-set breakdown."
        actions={
          <Link href="/analytics" className="btn-secondary h-10 text-xs">
            Progress analytics
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Completed sessions"
          value={stats.totalSessions}
          detail="across all programs"
          icon={CalendarCheck}
          accent
        />
        <StatCard
          label="Total tonnage"
          value={formatTonnage(stats.totalTonnage)}
          detail={`${formatNumber(stats.totalSets)} working sets`}
          icon={Weight}
        />
        <StatCard
          label="PR sets"
          value={stats.totalPrs}
          detail="all-time estimated 1RMs"
          icon={Trophy}
        />
        <StatCard
          label="Average duration"
          value={formatDuration(stats.averageDuration)}
          detail="per completed session"
          icon={Timer}
        />
      </div>

      <HistoryBrowser sessions={sessions} />

      <p className="mt-4 flex items-center gap-2 font-mono text-[9px] uppercase tracking-wider text-white/20">
        <Layers3 className="h-3 w-3" />
        Warm-up sets are stored but excluded from tonnage and weekly volume
        <span className="ml-auto inline-flex items-center gap-1">
          <Clock className="h-3 w-3" /> local time
        </span>
      </p>
    </div>
  );
}

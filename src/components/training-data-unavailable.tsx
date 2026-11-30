"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Database, Download, HardDrive } from "lucide-react";
import { idbGet } from "@/lib/idb";
import { cn } from "@/lib/utils";
import type { DashboardData } from "@/lib/types";

export function TrainingDataUnavailable({ databaseAvailable }: { databaseAvailable?: boolean }) {
  const [cached, setCached] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (databaseAvailable !== false) return;
    idbGet<DashboardData>("training").then((value) => {
      if (value) setCached(value);
    }).catch(() => {});
  }, [databaseAvailable]);

  if (databaseAvailable !== false) return null;

  return (
    <div className="mb-5 rounded-2xl border border-amber-300/15 bg-amber-300/[0.04] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-300/20 bg-amber-300/[0.07] text-amber-200">
          <Database className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-ink">Training database unavailable on this deployment</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Nutrition and local storage still work. Training data is stored in SQLite on your local machine; on Vercel there is no persistent training database.
            {cached ? " A cached training snapshot was found below." : " Import a JSON backup or use the local desktop app."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/overview" className="btn-secondary h-9 text-[10px]"><Download className="h-3.5 w-3.5" />Import backup</Link>
            <Link href="/nutrition" className="btn-secondary h-9 text-[10px]">Nutrition</Link>
            <Link href="/training/focus" className="btn-primary h-9 text-[10px]">Generate split</Link>
          </div>
          {cached ? (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Sessions", value: cached.weekStats.sessions },
                { label: "Hard sets", value: cached.weekStats.workingSets },
                { label: "Tonnage", value: `${Math.round(cached.weekStats.tonnage)}kg` },
                { label: "PRs", value: cached.weekStats.prs },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-white/[0.055] bg-white/[0.015] p-2.5">
                  <p className="font-mono text-[8px] uppercase tracking-wider text-faint">{item.label}</p>
                  <p className="mt-1 font-mono text-[13px] font-medium tabular-nums text-ink">{item.value}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-faint"><HardDrive className="h-3 w-3" />No cached training snapshot found in this browser.</p>
          )}
        </div>
      </div>
    </div>
  );
}

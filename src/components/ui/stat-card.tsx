import type { ComponentType } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  trend,
  accent = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
  trend?: number | null;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-edge bg-panel/80 p-4 transition-colors hover:border-edge-strong sm:p-5",
        className
      )}
    >
      {accent && (
        <div className="pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full bg-accent/[0.07] blur-2xl" />
      )}
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-faint">
          {label}
        </p>
        {Icon && (
          <Icon
            className={cn(
              "h-4 w-4 shrink-0",
              accent ? "text-accent/80" : "text-white/20"
            )}
            strokeWidth={1.8}
          />
        )}
      </div>
      <p className="stat-value mt-3">{value}</p>
      <div className="mt-1.5 flex items-center gap-2">
        {trend != null && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-mono text-[10px]",
              trend >= 0 ? "text-emerald-300" : "text-rose-300"
            )}
          >
            {trend >= 0 ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            {Math.abs(trend).toFixed(1)}%
          </span>
        )}
        {detail && <p className="truncate text-[11px] text-faint">{detail}</p>}
      </div>
    </div>
  );
}

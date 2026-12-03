import { HYPERTROPHY_LANDMARKS, MUSCLE_GROUPS, getVolumeZone, ZONE_META } from "@/lib/constants";
import type { VolumeWeek } from "@/lib/types";
import { cn } from "@/lib/utils";

export function VolumeBars({
  week,
  className,
}: {
  week: VolumeWeek;
  className?: string;
}) {
  const maxValue = Math.max(
    HYPERTROPHY_LANDMARKS.mrv + 2,
    ...MUSCLE_GROUPS.map((muscle) => (week.counts[muscle] ?? 0) + (week.indirectCounts?.[muscle] ?? 0))
  );
  const marks = [
    HYPERTROPHY_LANDMARKS.mev,
    HYPERTROPHY_LANDMARKS.mavLow,
    HYPERTROPHY_LANDMARKS.mavHigh,
    HYPERTROPHY_LANDMARKS.mrv,
  ].map((mark) => ({ mark, left: (mark / maxValue) * 100 }));

  return (
    <div className={cn("space-y-2.5", className)}>
      {MUSCLE_GROUPS.map((muscle) => {
        const count = week.counts[muscle] ?? 0;
        const indirect = week.indirectCounts?.[muscle] ?? 0;
        const zone = getVolumeZone(count);
        const meta = ZONE_META[zone];
        return (
          <div
            key={muscle}
            className="grid grid-cols-[54px_1fr_84px] items-center gap-2.5 sm:grid-cols-[68px_1fr_88px] sm:gap-3"
          >
            <span className="text-[11px] font-medium text-muted">{muscle}</span>
            <div className="relative h-[7px] overflow-visible rounded-full bg-raised">
              <div
                className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, ((count + indirect) / maxValue) * 100)}%`,
                  backgroundColor: meta.color,
                  boxShadow: count > 0 ? `0 0 12px -2px ${meta.color}80` : "none",
                }}
              />
              {marks.map(({ mark, left }) => (
                <span
                  key={mark}
                  className="absolute -top-[2px] h-[11px] w-px bg-raised"
                  style={{ left: `${left}%` }}
                  aria-hidden
                />
              ))}
            </div>
            <div className="flex items-baseline justify-end gap-1.5 whitespace-nowrap">
              <span
                className="font-mono text-xs font-medium tabular-nums"
                style={{ color: count === 0 ? "var(--color-faint)" : meta.color }}
              >
                {count}
              </span>
              {indirect > 0 ? (
                <span className="font-mono text-[8px] tabular-nums text-faint" title="indirect sets (secondary muscle)">+{indirect} ind</span>
              ) : null}
              <span className="font-mono text-[8px] uppercase tracking-wider text-faint">
                sets
              </span>
            </div>
          </div>
        );
      })}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3">
          {[
            { label: "MEV", mark: HYPERTROPHY_LANDMARKS.mev },
            { label: "MAV", mark: HYPERTROPHY_LANDMARKS.mavLow },
            { label: "MRV", mark: HYPERTROPHY_LANDMARKS.mrv },
          ].map((item) => (
            <span
              key={item.label}
              className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-wider text-faint"
            >
              <span className="h-2 w-px bg-raised" />
              {item.label} {item.mark}
            </span>
          ))}
        </div>
        <span className="font-mono text-[9px] text-faint">
          {week.totalSets} total
        </span>
      </div>
    </div>
  );
}

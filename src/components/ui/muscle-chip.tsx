import { MUSCLE_GROUPS, MUSCLE_META, type MuscleGroup } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function MuscleChip({
  muscle,
  className,
  dot = true,
}: {
  muscle: string;
  className?: string;
  dot?: boolean;
}) {
  const valid = MUSCLE_GROUPS.includes(muscle as MuscleGroup);
  const meta = valid ? MUSCLE_META[muscle as MuscleGroup] : null;
  const color = meta?.color ?? "#94A3B8";
  return (
    <span
      className={cn("chip", className)}
      style={{
        color: `color-mix(in srgb, ${color} 50%, var(--color-ink))`,
        borderColor: `${color}33`,
        backgroundColor: `${color}12`,
      }}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: color }}
        />
      )}
      {muscle}
    </span>
  );
}

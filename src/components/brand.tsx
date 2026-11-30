import Link from "next/link";
import { Dumbbell } from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function Brand({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-3", className)}
      aria-label={`${APP_NAME} home`}
    >
      <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-cyan-200 via-cyan-400 to-sky-500 shadow-[0_0_28px_-8px_rgba(34,211,238,0.65)] transition-transform duration-200 group-hover:scale-[1.04]">
        <span className="absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.35),transparent_45%)]" />
        <Dumbbell
          className="relative h-[18px] w-[18px] text-[#051014]"
          strokeWidth={2.6}
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-mono text-[15px] font-semibold uppercase tracking-[0.24em] text-ink">
          {APP_NAME}
        </span>
        {!compact && (
          <span className="mt-1.5 text-[8.5px] font-medium uppercase tracking-[0.26em] text-faint">
            {APP_TAGLINE}
          </span>
        )}
      </span>
    </Link>
  );
}

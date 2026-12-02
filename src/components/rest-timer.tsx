"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, Minus, Plus, Volume2, VolumeX, X } from "lucide-react";
import { playRestChime } from "@/lib/sound";
import { cn, formatTimer } from "@/lib/utils";

export interface RestTimerState {
  endsAt: number;
  duration: number;
  label: string;
}

export function RestTimer({
  rest,
  soundEnabled,
  onToggleSound,
  onAdjust,
  onDismiss,
  vibrationEnabled = true,
}: {
  rest: RestTimerState;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAdjust: (seconds: number) => void;
  onDismiss: () => void;
  vibrationEnabled?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const rangRef = useRef(false);
  const soundRef = useRef(soundEnabled);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    rangRef.current = false;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [rest.endsAt]);

  const remaining = Math.max(0, (rest.endsAt - now) / 1000);
  const complete = remaining <= 0.05;
  const progress =
    rest.duration > 0
      ? Math.min(1, Math.max(0, remaining / rest.duration))
      : 0;
  const circumference = 2 * Math.PI * 31;
  const urgent = remaining > 0 && remaining <= 10;

  useEffect(() => {
    if (complete && !rangRef.current) {
      rangRef.current = true;
      if (soundRef.current) playRestChime();
      if (vibrationEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate([90, 60, 90]);
        } catch {
          /* no-op */
        }
      }
    }
  }, [complete]);

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-50 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[370px]">
      <div
        className={cn(
          "pointer-events-auto animate-slide-up overflow-hidden rounded-2xl border bg-[#171b23]/97 shadow-[0_24px_70px_-18px_rgba(0,0,0,0.9)] backdrop-blur-2xl",
          complete ? "border-emerald-400/30" : "border-edge-strong"
        )}
        role="timer"
        aria-label={`Rest timer for ${rest.label}`}
      >
        <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
        <div className="flex items-center gap-4 p-4">
          <div className="relative grid h-[76px] w-[76px] shrink-0 place-items-center">
            <svg
              viewBox="0 0 76 76"
              className="absolute inset-0 -rotate-90"
              aria-hidden
            >
              <circle
                cx="38"
                cy="38"
                r="31"
                fill="none"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="5"
              />
              <circle
                cx="38"
                cy="38"
                r="31"
                fill="none"
                stroke={complete ? "#4ade80" : urgent ? "#fbbf24" : "#22d3ee"}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                className="transition-[stroke-dashoffset] duration-200 ease-linear"
              />
            </svg>
            <div className="relative flex flex-col items-center">
              <span
                className={cn(
                  "font-mono text-[19px] font-semibold leading-none tabular-nums tracking-[-0.04em]",
                  complete
                    ? "text-emerald-300"
                    : urgent
                      ? "text-amber-300"
                      : "text-ink"
                )}
              >
                {formatTimer(remaining)}
              </span>
              <span className="mt-1 font-mono text-[7px] uppercase tracking-[0.16em] text-faint">
                rest
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  complete ? "bg-emerald-400" : "animate-pulse-soft bg-accent"
                )}
              />
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
                {complete ? "Rest complete" : "Auto rest timer"}
              </p>
            </div>
            <p className="mt-1 truncate text-[13px] font-medium text-ink">
              {rest.label}
            </p>
            <p className="mt-0.5 text-[10.5px] text-faint">
              {complete
                ? "Start the next set when you're ready."
                : urgent
                  ? "Next set is coming up."
                  : "Breathe. Stay loose. Next set soon."}
            </p>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss rest timer"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-faint transition hover:bg-white/[0.06] hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 border-t border-white/[0.055] p-2.5">
          {!complete ? (
            <>
              <button
                type="button"
                onClick={() => onAdjust(-15)}
                className="btn h-9 flex-1 gap-1 rounded-lg border border-white/[0.07] bg-white/[0.04] text-[11px] font-medium text-muted hover:bg-white/[0.07] hover:text-ink"
              >
                <Minus className="h-3 w-3" />
                15s
              </button>
              <button
                type="button"
                onClick={() => onAdjust(15)}
                className="btn h-9 flex-1 gap-1 rounded-lg border border-white/[0.07] bg-white/[0.04] text-[11px] font-medium text-muted hover:bg-white/[0.07] hover:text-ink"
              >
                <Plus className="h-3 w-3" />
                15s
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="btn h-9 flex-[1.4] rounded-lg border border-white/[0.07] bg-white/[0.04] text-[11px] font-medium text-muted hover:bg-white/[0.07] hover:text-ink"
              >
                Skip rest
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="btn h-9 flex-1 gap-1.5 rounded-lg bg-emerald-400/15 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-400/20"
            >
              <BellRing className="h-3.5 w-3.5" />
              Back to the bar
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? "Mute rest chime" : "Enable rest chime"}
            aria-pressed={soundEnabled}
            className={cn(
              "btn h-9 w-9 shrink-0 rounded-lg border border-white/[0.07] bg-white/[0.04] p-0 text-faint hover:text-ink",
              soundEnabled && "text-accent"
            )}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

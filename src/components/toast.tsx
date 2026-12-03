"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
}

export function toast(
  message: string,
  tone: ToastTone = "info",
  action?: { label: string; onClick: () => void },
  durationMs = 4600,
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("loadline:toast", {
      detail: { message, tone, action, durationMs },
    })
  );
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    let counter = 0;
    function onToast(event: Event) {
      const custom = event as CustomEvent<{ message: string; tone: ToastTone; action?: { label: string; onClick: () => void }; durationMs?: number }>;
      counter += 1;
      const id = Date.now() + counter;
      setItems((prev) => [
        ...prev.slice(-3),
        { id, message: custom.detail.message, tone: custom.detail.tone, action: custom.detail.action },
      ]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, custom.detail.durationMs ?? 4600);
    }
    window.addEventListener("loadline:toast", onToast);
    return () => window.removeEventListener("loadline:toast", onToast);
  }, []);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-[max(1rem,env(safe-area-inset-left))] right-[max(1rem,env(safe-area-inset-right))] top-[calc(72px+env(safe-area-inset-top))] z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-5 sm:top-5 sm:w-[380px]"
    >
      {items.map((item) => {
        const Icon =
          item.tone === "success"
            ? CheckCircle2
            : item.tone === "error"
              ? AlertCircle
              : Info;
        return (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex w-full animate-slide-up items-start gap-3 rounded-xl border bg-panel/95 p-3.5 shadow-[0_16px_50px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl",
              item.tone === "error"
                ? "border-rose-400/25"
                : item.tone === "success"
                  ? "border-emerald-400/25"
                  : "border-edge"
            )}
          >
            <Icon
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                item.tone === "success"
                  ? "text-emerald-300"
                  : item.tone === "error"
                    ? "text-rose-300"
                    : "text-accent"
              )}
              strokeWidth={2}
            />
            <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink">
              {item.message}
            </p>
            {item.action ? (
              <button
                type="button"
                onClick={() => { item.action?.onClick(); setItems((prev) => prev.filter((i) => i.id !== item.id)); }}
                className="shrink-0 rounded-md border border-edge-strong px-2 py-1 text-[11px] font-semibold text-ink transition hover:bg-raised"
              >
                {item.action.label}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                setItems((prev) => prev.filter((i) => i.id !== item.id))
              }
              className="text-faint transition hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

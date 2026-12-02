"use client";

import { useEffect, useRef } from "react";

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

/**
 * Keeps the screen on while `active` is true. Re-acquires on visibility
 * changes and releases on cleanup. No-op on unsupported browsers.
 */
export function WakeLock({ active }: { active: boolean }) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function acquire() {
      if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
      if (document.visibilityState !== "visible") return;
      try {
        const wakeLock = (navigator as unknown as { wakeLock?: { request: (type: string) => Promise<WakeLockSentinelLike> } }).wakeLock;
        const sentinel = await wakeLock?.request("screen");
        if (!sentinel) return;
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
      } catch {
        // ignore — permission, battery, or unsupported
      }
    }

    async function release() {
      try {
        await sentinelRef.current?.release();
      } catch {
        // ignore
      }
      sentinelRef.current = null;
    }

    acquire();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        if (!sentinelRef.current) acquire();
      } else {
        release();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      release();
    };
  }, [active]);

  return null;
}

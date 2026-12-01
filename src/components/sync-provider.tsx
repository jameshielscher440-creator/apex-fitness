"use client";

import { useEffect } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import { initializeSync, queuePush, syncNow, loadSyncMeta } from "@/lib/sync-engine";

export function SyncProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    const run = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (loadSyncMeta().firstSyncDone) {
        syncNow().catch(() => {});
      } else {
        initializeSync().catch(() => {});
      }
    };

    client.auth.getSession().then(({ data }) => {
      if (data.session?.user) run();
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) run();
    });

    const onFocus = () => {
      if (document.visibilityState === "visible") run();
    };
    const onOnline = () => run();
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onFocus);
    const interval = window.setInterval(run, 60_000);

    return () => {
      sub.subscription.unsubscribe();
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  // Persist nutrition edits even when another tab changed the state.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (event: StorageEvent) => {
      if (event.key === "trendline.state.v1") queuePush("nutrition");
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  return <>{children}</>;
}

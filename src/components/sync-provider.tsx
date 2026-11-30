"use client";

import { useEffect } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import { pullState, queuePush } from "@/lib/sync-engine";

export function SyncProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getSession().then(({ data }) => {
      if (data.session?.user) pullState().catch(() => {});
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) pullState().catch(() => {});
    });
    const onFocus = () => { pullState().catch(() => {}); };
    const onVisibility = () => { if (document.visibilityState === "visible") pullState().catch(() => {}); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Debounced push when local storage changes (nutrition)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = () => queuePush("nutrition");
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  return <>{children}</>;
}

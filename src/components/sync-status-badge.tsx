"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Cloud, CloudOff, Loader2, RefreshCw } from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { hasDirty, loadSyncMeta, syncNow } from "@/lib/sync-engine";
import { cn } from "@/lib/utils";

export function SyncStatusBadge({ compact = false }: { compact?: boolean }) {
  const [online, setOnline] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState(loadSyncMeta());
  const configured = isSupabaseConfigured();

  useEffect(() => {
    setOnline(navigator.onLine);
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session?.user)));
    const { data: sub } = client.auth.onAuthStateChange((_event, session) =>
      setSignedIn(Boolean(session?.user)),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const refresh = () => {
      setMeta(loadSyncMeta());
      setDirty(hasDirty());
    };
    refresh();
    const interval = window.setInterval(refresh, 2500);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("apex:sync-meta", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("apex:sync-meta", refresh);
    };
  }, []);

  async function run() {
    setBusy(true);
    try {
      await syncNow();
      setMeta(loadSyncMeta());
      setDirty(hasDirty());
    } finally {
      setBusy(false);
    }
  }

  const state = !configured
    ? { label: "Local only", tone: "text-faint", icon: CloudOff }
    : !online
      ? { label: "Offline", tone: "text-amber-200", icon: CloudOff }
      : !signedIn
        ? { label: "Local only", tone: "text-faint", icon: CloudOff }
        : dirty
          ? { label: "Pending sync", tone: "text-amber-200", icon: AlertTriangle }
          : { label: "Synced", tone: "text-emerald-300", icon: Cloud };

  const Icon = state.icon;

  if (compact) {
    return (
      <button
        type="button"
        onClick={run}
        disabled={busy || !signedIn || !online}
        className={cn(
          "chip border-white/[0.09] bg-white/[0.03] text-[9px]",
          state.tone,
        )}
        title={meta.lastSyncedAt ? `Last sync ${new Date(meta.lastSyncedAt).toLocaleString()}` : "Local-only until you sign in"}
      >
        {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Icon className="h-3 w-3" />}
        <span className="hidden min-[360px]:inline">{state.label}</span>
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3.5">
      <div className="flex items-center gap-2">
        <span className={cn("relative flex h-2 w-2", online && signedIn && "text-emerald-400")}>
          <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-40", signedIn && online ? "animate-ping bg-emerald-400" : "bg-white/30")} />
          <span className={cn("relative inline-flex h-2 w-2 rounded-full", signedIn && online ? "bg-emerald-400" : "bg-white/30")} />
        </span>
        <span className={cn("font-mono text-[10px] uppercase tracking-[0.16em]", state.tone)}>
          {state.label}
        </span>
        <button
          type="button"
          onClick={run}
          disabled={busy || !signedIn || !online}
          className="ml-auto text-faint transition hover:text-ink disabled:opacity-40"
          aria-label="Sync now"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-faint">
        {configured
          ? signedIn
            ? meta.lastSyncedAt
              ? `Cloud backup · ${new Date(meta.lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : "Signed in · waiting for first sync"
            : "Saved on this device. Sign in to sync."
          : "Offline-first. Every set is saved locally."}
      </p>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Cloud, Loader2, LogIn, LogOut, Mail, RefreshCw } from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  loadSyncMeta,
  needsInitialSyncChoice,
  resolveInitialSync,
  syncNow,
} from "@/lib/sync-engine";
import { toast } from "@/components/toast";

export function AccountSyncCard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [needsChoice, setNeedsChoice] = useState(false);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    client.auth.getSession().then(({ data }) => setUserEmail(data.session?.user?.email ?? null));
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => setUserEmail(session?.user?.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userEmail) {
      setNeedsChoice(false);
      return;
    }
    let active = true;
    needsInitialSyncChoice().then((choice) => {
      if (active) setNeedsChoice(choice);
    });
    return () => {
      active = false;
    };
  }, [userEmail]);

  async function signInPassword() {
    const client = getSupabaseClient();
    if (!client) { toast("Supabase not configured.", "error"); return; }
    setBusy(true);
    try {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast("Signed in", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Sign-in failed", "error");
    } finally { setBusy(false); }
  }

  async function sendMagicLink() {
    const client = getSupabaseClient();
    if (!client) { toast("Supabase not configured.", "error"); return; }
    setBusy(true);
    try {
      const { error } = await client.auth.signInWithOtp({ email });
      if (error) throw error;
      toast("Magic link sent", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Magic link failed", "error");
    } finally { setBusy(false); }
  }

  async function signOut() {
    const client = getSupabaseClient();
    if (!client) return;
    await client.auth.signOut();
    toast("Signed out", "success");
  }

  async function doSync() {
    setBusy(true);
    try {
      const result = await syncNow();
      setStatus(result.message);
      toast(result.message, result.ok ? "success" : "info");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Sync failed", "error");
    } finally { setBusy(false); }
  }

  async function choose(mode: "merge" | "cloud" | "local") {
    setBusy(true);
    try {
      const result = await resolveInitialSync(mode);
      setStatus(result.message);
      setNeedsChoice(false);
      toast(result.message, result.ok ? "success" : "error");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not sync", "error");
    } finally {
      setBusy(false);
    }
  }

  const configured = isSupabaseConfigured();
  const meta = loadSyncMeta();

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Cloud className="h-4 w-4" /></span>
        <div>
          <p className="eyebrow">Account & cloud sync</p>
          <h3 className="mt-0.5 text-[13px] font-semibold text-ink">Optional Supabase sync</h3>
        </div>
      </div>
      {!configured ? <p className="mb-3 text-[11px] text-faint">Supabase not configured. Add env vars or override in settings. App stays fully offline.</p> : null}
      {userEmail ? (
        <div className="mb-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-3">
          <p className="text-[11px] text-emerald-200/90">Signed in as {userEmail}</p>
          <p className="mt-1 text-[10px] text-faint">Last synced: {meta.lastSyncedAt ? new Date(meta.lastSyncedAt).toLocaleString() : "never"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" className="field h-9 text-[11px]" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password (optional for magic link)" className="field h-9 text-[11px]" />
          <div className="flex gap-2">
            <button type="button" onClick={signInPassword} disabled={busy || !email || !password} className="btn-primary h-9 flex-1 text-[11px]"><LogIn className="h-3.5 w-3.5" />Sign in</button>
            <button type="button" onClick={sendMagicLink} disabled={busy || !email} className="btn-secondary h-9 flex-1 text-[11px]"><Mail className="h-3.5 w-3.5" />Magic link</button>
          </div>
        </div>
      )}
      {userEmail && needsChoice ? (
        <div className="mb-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-3">
          <p className="text-[11px] font-medium text-amber-100">Cloud data found</p>
          <p className="mt-1 text-[10px] leading-relaxed text-muted">
            This device and your cloud account both have app data. Merge is the safe default; nothing is deleted. AI assistant settings are included.
          </p>
          <div className="mt-2.5 grid gap-1.5">
            <button type="button" onClick={() => choose("merge")} disabled={busy} className="btn-primary h-8 text-[10px]">
              Merge both (recommended)
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => choose("cloud")} disabled={busy} className="btn-secondary h-8 text-[10px]">
                Cloud wins
              </button>
              <button type="button" onClick={() => choose("local")} disabled={busy} className="btn-secondary h-8 text-[10px]">
                This device wins
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={doSync} disabled={busy || !userEmail} className="btn-secondary h-9 flex-1 text-[11px]"><RefreshCw className="h-3.5 w-3.5" />Sync now</button>
        {userEmail ? <button type="button" onClick={signOut} className="btn-ghost h-9 text-[11px]"><LogOut className="h-3.5 w-3.5" />Sign out</button> : null}
      </div>
      {status ? <p className="mt-2 text-[10px] text-faint">{status}</p> : null}
    </div>
  );
}

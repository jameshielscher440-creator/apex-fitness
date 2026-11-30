import { getSupabaseClient } from "./supabase";
import { idbGet, idbSet } from "./idb";
import { exportTrainingBackup, importTrainingBackup } from "@/app/actions";

export type SyncStatus = "unconfigured" | "signed-out" | "syncing" | "synced" | "offline" | "error";

const META_KEY = "apex.sync.meta.v1";
const QUEUE_KEY = "apex.sync.queue.v1";

interface SyncMeta { lastSyncedAt: string | null; lastPushedAt: string | null; }

export function loadSyncMeta(): SyncMeta {
  if (typeof window === "undefined") return { lastSyncedAt: null, lastPushedAt: null };
  try { return JSON.parse(localStorage.getItem(META_KEY) || "{}") ?? { lastSyncedAt: null, lastPushedAt: null }; } catch { return { lastSyncedAt: null, lastPushedAt: null }; }
}

export function saveSyncMeta(meta: SyncMeta) {
  if (typeof window === "undefined") return;
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

async function getPayload(key: string): Promise<unknown | null> {
  if (key === "nutrition") {
    try { return JSON.parse(localStorage.getItem("trendline.state.v1") || "null"); } catch { return null; }
  }
  if (key === "focus") {
    try { return JSON.parse(localStorage.getItem("apex.focus.v1") || "null"); } catch { return null; }
  }
  if (key === "training") {
    try { return await exportTrainingBackup(); } catch { return null; }
  }
  return await idbGet(key);
}

async function applyPayload(key: string, payload: unknown) {
  if (key === "nutrition") {
    localStorage.setItem("trendline.state.v1", JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent("apex:sync-applied", { detail: { key } }));
    return;
  }
  if (key === "focus") {
    localStorage.setItem("apex.focus.v1", JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent("apex:sync-applied", { detail: { key } }));
    return;
  }
  if (key === "training") {
    try { await importTrainingBackup(payload); } catch {}
    window.dispatchEvent(new CustomEvent("apex:sync-applied", { detail: { key } }));
    return;
  }
  await idbSet(key, payload);
}

export async function pushState(key: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return false;
  const payload = await getPayload(key);
  if (payload == null) return false;
  const { error } = await client.from("user_app_state").upsert(
    { user_id: user.id, state_key: key, payload, updated_at: new Date().toISOString() },
    { onConflict: "user_id,state_key" }
  );
  if (error) return false;
  const meta = loadSyncMeta();
  meta.lastPushedAt = new Date().toISOString();
  saveSyncMeta(meta);
  return true;
}

export async function pullState(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return false;
  const meta = loadSyncMeta();
  const { data, error } = await client
    .from("user_app_state")
    .select("state_key,payload,updated_at")
    .eq("user_id", user.id);
  if (error || !data) return false;
  let applied = false;
  for (const row of data) {
    const key = row.state_key as string;
    const remoteUpdated = row.updated_at as string;
    const localMeta = loadSyncMeta();
    const localUpdated = localMeta.lastSyncedAt;
    // Apply if remote is newer or we've never synced
    if (!localUpdated || new Date(remoteUpdated) > new Date(localUpdated)) {
      await applyPayload(key, row.payload);
      applied = true;
    }
  }
  const meta2 = loadSyncMeta();
  meta2.lastSyncedAt = new Date().toISOString();
  saveSyncMeta(meta2);
  return applied;
}

let pushTimers: Record<string, number> = {};

export function queuePush(key: string, delayMs = 1500) {
  if (typeof window === "undefined") return;
  if (pushTimers[key]) window.clearTimeout(pushTimers[key]);
  pushTimers[key] = window.setTimeout(() => {
    pushState(key).catch(() => {});
  }, delayMs);
}

export async function syncNow(): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: "Supabase not configured." };
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session?.user) return { ok: false, message: "Sign in first." };
  if (!navigator.onLine) return { ok: false, message: "Offline." };
  await pullState().catch(() => {});
  const keys = ["nutrition", "focus", "training"];
  let pushed = 0;
  for (const key of keys) {
    const ok = await pushState(key).catch(() => false);
    if (ok) pushed += 1;
  }
  const meta = loadSyncMeta();
  meta.lastSyncedAt = new Date().toISOString();
  saveSyncMeta(meta);
  return { ok: true, message: `Synced ${pushed}/${keys.length} state keys.` };
}

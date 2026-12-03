import { getSupabaseClient } from "./supabase";
import { idbDelete, idbGet, idbSet } from "./idb";
import {
  TRAINING_STORAGE_KEY,
  loadTrainingState,
  mergeSeedCatalog,
  mergeTrainingStates,
  persistTrainingState,
} from "./apex/store";
import type { TrainingState } from "./apex/types";

export type SyncStatus = "unconfigured" | "signed-out" | "syncing" | "synced" | "offline" | "error";

export interface SyncMeta {
  lastSyncedAt: string | null;
  lastPushedAt: string | null;
  lastPulledAt: string | null;
  firstSyncDone?: boolean;
}

type SyncKey = "training" | "nutrition" | "focus" | "ai" | "settings";

const META_KEY = "apex.sync.meta.v1";
const QUEUE_KEY = "apex.sync.queue.v1";
const NUTRITION_KEY = "trendline.state.v1";
const FOCUS_KEY = "apex.focus.v1";
const AI_KEY = "apex.ai.v1";
const SETTINGS_KEY = "apex.settings.v1";
const ALL_KEYS: SyncKey[] = ["training", "nutrition", "focus", "ai", "settings"];

const EMPTY_META: SyncMeta = {
  lastSyncedAt: null,
  lastPushedAt: null,
  lastPulledAt: null,
  firstSyncDone: false,
};

export function loadSyncMeta(): SyncMeta {
  if (typeof window === "undefined") return { ...EMPTY_META };
  try {
    return { ...EMPTY_META, ...(JSON.parse(localStorage.getItem(META_KEY) || "{}") as SyncMeta) };
  } catch {
    return { ...EMPTY_META };
  }
}

export function saveSyncMeta(meta: SyncMeta) {
  if (typeof window === "undefined") return;
  localStorage.setItem(META_KEY, JSON.stringify(meta));
  window.dispatchEvent(new CustomEvent("apex:sync-meta", { detail: meta }));
}

function readDirty(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(QUEUE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeDirty(queue: Record<string, string>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

let pushTimers: Partial<Record<SyncKey, number>> = {};

// Sync pause used while a reset is applied so stale pulls can't win.
let syncPaused = false;
export function pauseSync(paused = true) { syncPaused = paused; }
export function isSyncPaused() { return syncPaused; }

export function markDirty(key: SyncKey) {
  const queue = readDirty();
  queue[key] = new Date().toISOString();
  writeDirty(queue);
}

function clearDirty(key: SyncKey) {
  const queue = readDirty();
  delete queue[key];
  writeDirty(queue);
}

export function hasDirty(key?: SyncKey): boolean {
  const queue = readDirty();
  return key ? Boolean(queue[key]) : Object.keys(queue).length > 0;
}

function parseLocal(key: SyncKey): unknown {
  if (typeof window === "undefined") return null;
  try {
    const storageKey =
      key === "training"
        ? TRAINING_STORAGE_KEY
        : key === "nutrition"
          ? NUTRITION_KEY
          : key === "focus"
            ? FOCUS_KEY
            : key === "ai"
              ? AI_KEY
              : SETTINGS_KEY;
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function getPayload(key: SyncKey): Promise<unknown | null> {
  if (key === "training") return (await loadTrainingState()) ?? parseLocal("training");
  return parseLocal(key);
}

function stampOf(item: any): number {
  const value = item?.updatedAt ?? item?.createdAt ?? null;
  const parsed = value ? Date.parse(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function mergeByKey<T extends { id?: string }>(
  local: T[] | undefined,
  remote: T[] | undefined,
  deleted: Record<string, string>,
  entity: string,
): T[] {
  const map = new Map<string, T>();
  for (const item of local ?? []) if (item?.id) map.set(item.id, item);
  for (const item of remote ?? []) {
    if (!item?.id) continue;
    const existing = map.get(item.id);
    if (!existing) map.set(item.id, item);
    else map.set(item.id, stampOf(item) > stampOf(existing) ? item : existing);
  }
  return Array.from(map.values()).filter((item) => {
    if (!item?.id) return false;
    const tombstone = deleted[`${entity}:${item.id}`];
    if (!tombstone) return true;
    return stampOf(item) > Date.parse(tombstone);
  });
}

function mergeTombstones(
  a: Record<string, string> | undefined,
  b: Record<string, string> | undefined,
) {
  const merged: Record<string, string> = { ...(a ?? {}) };
  for (const [key, value] of Object.entries(b ?? {})) {
    if (!merged[key] || Date.parse(value) > Date.parse(merged[key])) merged[key] = value;
  }
  return merged;
}

/** Timestamp/tombstone-aware union of remote nutrition data with local edits. */
export function mergeNutritionStates(local: any, remote: any) {
  if (!remote || remote.version !== 1 || !remote.profile) return local;
  if (!local || local.version !== 1 || !local.profile) return remote;
  // A reset-to-zero state is authoritative; never merge stale entries back in.
  if (remote.hasResetToZero) return remote;
  if (local.hasResetToZero) return local;
  const deleted = mergeTombstones(local.deleted, remote.deleted);
  return {
    ...local,
    foods: mergeByKey(local.foods, remote.foods, deleted, "food"),
    recipes: mergeByKey(local.recipes, remote.recipes, deleted, "recipe"),
    entries: mergeByKey(local.entries, remote.entries, deleted, "entry"),
    weighIns: mergeByKey(local.weighIns, remote.weighIns, deleted, "weighIn"),
    checkIns: mergeByKey(local.checkIns, remote.checkIns, deleted, "checkIn"),
    deleted,
    hasResetToZero: Boolean(local.hasResetToZero || remote.hasResetToZero),
  };
}

function applyNutritionPayload(payload: unknown, mode: "merge" | "replace" = "merge") {
  if (syncPaused) return false;
  if (typeof window === "undefined" || !payload) return false;
  const remote = payload as any;
  if (remote.version !== 1 || !remote.profile) return false;
  const local = parseLocal("nutrition") as any;
  const reset = Boolean(remote.hasResetToZero);
  const next = mode === "replace" || reset ? remote : mergeNutritionStates(local, remote);
  localStorage.setItem(NUTRITION_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent("apex:nutrition-merged", { detail: { state: next } }));
  return true;
}

async function applyTrainingPayload(payload: unknown, mode: "merge" | "replace" = "merge") {
  if (syncPaused) return null;
  if (!payload || typeof payload !== "object") return null;
  const remote = payload as TrainingState;
  if (remote.schemaVersion !== 2 || !Array.isArray(remote.exercises)) return null;
  const local = await loadTrainingState();
  // A reset-to-zero cloud state is authoritative; do not merge stale data back in.
  const reset = Boolean(remote.hasResetToZero);
  const merged = mode === "replace" || reset || !local ? remote : mergeTrainingStates(local, remote);
  const base = mergeSeedCatalog(merged);
  persistTrainingState(base, "remote");
  window.dispatchEvent(
    new CustomEvent("apex:training-merged", { detail: { key: "training", state: base } }),
  );
  return base;
}

/** Settings sync: newest `updatedAt` wins. */
function applySettingsPayload(payload: unknown, mode: "merge" | "replace" = "merge") {
  if (typeof window === "undefined" || !payload || typeof payload !== "object") return false;
  const remote = payload as { updatedAt?: string };
  const localRaw = localStorage.getItem(SETTINGS_KEY);
  const local = localRaw ? (JSON.parse(localRaw) as { updatedAt?: string }) : null;
  if (mode === "merge" && local && stampOf(local) >= stampOf(remote)) return false;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
  window.dispatchEvent(new CustomEvent("apex:settings-changed", { detail: payload }));
  return true;
}

function applyFocusPayload(payload: unknown, mode: "merge" | "replace" = "merge") {
  if (typeof window === "undefined" || !payload) return false;
  if (mode === "merge" && localStorage.getItem(FOCUS_KEY)) return false;
  localStorage.setItem(FOCUS_KEY, JSON.stringify(payload));
  window.dispatchEvent(new CustomEvent("apex:sync-applied", { detail: { key: "focus" } }));
  return true;
}

/** AI assistant settings are a single record; newest `updatedAt` wins. */
function applyAiPayload(payload: unknown, mode: "merge" | "replace" = "merge") {
  if (typeof window === "undefined" || !payload || typeof payload !== "object") return false;
  const remote = payload as Record<string, unknown>;
  if (remote.provider !== "openai-compatible" && remote.provider !== "local-only") return false;
  const local = parseLocal("ai") as Record<string, unknown> | null;
  if (mode === "merge" && local && stampOf(local) >= stampOf(remote)) return false;
  localStorage.setItem(AI_KEY, JSON.stringify(remote));
  window.dispatchEvent(new CustomEvent("apex:sync-applied", { detail: { key: "ai" } }));
  return true;
}

async function currentUser() {
  const client = getSupabaseClient();
  if (!client) return { client: null, user: null };
  const { data } = await client.auth.getSession();
  return { client, user: data.session?.user ?? null };
}

export async function hasRemoteState(): Promise<boolean> {
  const { client, user } = await currentUser();
  if (!client || !user) return false;
  const { count, error } = await client
    .from("user_app_state")
    .select("state_key", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (error) return false;
  return (count ?? 0) > 0;
}

export async function needsInitialSyncChoice(): Promise<boolean> {
  if (loadSyncMeta().firstSyncDone) return false;
  return hasRemoteState();
}

/** Pull every key and merge it into local state. */
export async function pullState(): Promise<boolean> {
  if (syncPaused) return false;
  const { client, user } = await currentUser();
  if (!client || !user) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  const { data, error } = await client
    .from("user_app_state")
    .select("state_key,payload,updated_at")
    .eq("user_id", user.id);
  if (error || !data) return false;

  let applied = false;
  for (const row of data) {
    const key = row.state_key as SyncKey;
    if (key === "training") {
      const merged = await applyTrainingPayload(row.payload, "merge");
      applied = Boolean(merged) || applied;
    } else if (key === "nutrition") {
      applied = applyNutritionPayload(row.payload, "merge") || applied;
    } else if (key === "focus") {
      applied = applyFocusPayload(row.payload, "merge") || applied;
    } else if (key === "ai") {
      applied = applyAiPayload(row.payload, "merge") || applied;
    } else if (key === "settings") {
      applied = applySettingsPayload(row.payload, "merge") || applied;
    }
  }
  const meta = loadSyncMeta();
  meta.lastPulledAt = new Date().toISOString();
  meta.lastSyncedAt = meta.lastPulledAt;
  saveSyncMeta(meta);
  return applied;
}

/**
 * Push one key. Training merges the cloud row first so it is never clobbered,
 * unless the caller explicitly chose "this device wins" for the first sync.
 */
export async function pushState(
  key: SyncKey,
  options: { skipRemoteMerge?: boolean } = {},
): Promise<boolean> {
  if (syncPaused) return false;
  const { client, user } = await currentUser();
  if (!client || !user) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;

  if (key === "training" && !options.skipRemoteMerge) {
    const local = await loadTrainingState();
    const { data, error } = local?.hasResetToZero
      ? { data: null, error: null }
      : await client
          .from("user_app_state")
          .select("payload")
          .eq("user_id", user.id)
          .eq("state_key", "training")
          .maybeSingle();
    if (!error && data?.payload && !local?.hasResetToZero) {
      await applyTrainingPayload(data.payload, "merge");
    }
  }

  const payload = await getPayload(key);
  if (payload == null) return false;
  const { error } = await client.from("user_app_state").upsert(
    { user_id: user.id, state_key: key, payload, updated_at: new Date().toISOString() },
    { onConflict: "user_id,state_key" },
  );
  if (error) return false;
  clearDirty(key);
  const meta = loadSyncMeta();
  meta.lastPushedAt = new Date().toISOString();
  meta.lastSyncedAt = meta.lastPushedAt;
  saveSyncMeta(meta);
  return true;
}

export function queuePush(key: SyncKey, delayMs = 1500) {
  if (typeof window === "undefined" || syncPaused) return;
  markDirty(key);
  if (pushTimers[key]) window.clearTimeout(pushTimers[key]);
  pushTimers[key] = window.setTimeout(() => {
    pushState(key).catch(() => {});
  }, delayMs);
}

/** Cancel any pending debounced pushes and clear the dirty queue. */
export function clearPendingPushes() {
  if (typeof window === "undefined") return;
  for (const key of Object.keys(pushTimers) as SyncKey[]) {
    window.clearTimeout(pushTimers[key]);
    delete pushTimers[key];
  }
  writeDirty({});
}

/** Clear stale app data from localStorage + IndexedDB, preserving Supabase auth tokens. */
const APP_LOCAL_KEYS = [
  TRAINING_STORAGE_KEY,
  NUTRITION_KEY,
  FOCUS_KEY,
  AI_KEY,
  QUEUE_KEY,
];
const APP_IDB_KEYS = [
  TRAINING_STORAGE_KEY,
  NUTRITION_KEY,
  FOCUS_KEY,
  AI_KEY,
];
export async function clearLocalAppData(): Promise<void> {
  if (typeof window === "undefined") return;
  for (const key of APP_LOCAL_KEYS) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }
  // Never remove Supabase `sb-*` / `supabase.*` auth keys.
  await Promise.all(APP_IDB_KEYS.map((key) => idbDelete(key)));
}

/** Delete every cloud row for this user (auth session preserved). */
export async function clearRemoteState(): Promise<boolean> {
  const { client, user } = await currentUser();
  if (!client || !user) return false;
  const { error } = await client.from("user_app_state").delete().eq("user_id", user.id);
  return !error;
}

/** Upsert a known payload with a fresh timestamp; no stale remote merge. */
export async function pushPayload(key: SyncKey, payload: unknown, updatedAt = new Date().toISOString()): Promise<boolean> {
  const { client, user } = await currentUser();
  if (!client || !user) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  const { error } = await client.from("user_app_state").upsert(
    { user_id: user.id, state_key: key, payload, updated_at: updatedAt },
    { onConflict: "user_id,state_key" },
  );
  if (error) return false;
  clearDirty(key);
  const meta = loadSyncMeta();
  meta.lastPushedAt = updatedAt;
  meta.lastSyncedAt = updatedAt;
  saveSyncMeta(meta);
  return true;
}

/** Resolve the very first sign-in on a device with an explicit strategy. */
export async function resolveInitialSync(mode: "merge" | "cloud" | "local") {
  const { client, user } = await currentUser();
  if (!client || !user) return { ok: false, message: "Sign in first." };
  const { data, error } = await client
    .from("user_app_state")
    .select("state_key,payload")
    .eq("user_id", user.id);
  if (error) return { ok: false, message: error.message };

  for (const row of data ?? []) {
    const key = row.state_key as SyncKey;
    if (mode === "merge") {
      if (key === "training") await applyTrainingPayload(row.payload, "merge");
      else if (key === "nutrition") applyNutritionPayload(row.payload, "merge");
      else if (key === "focus") applyFocusPayload(row.payload, "merge");
      else if (key === "ai") applyAiPayload(row.payload, "merge");
    } else if (mode === "cloud") {
      if (key === "training") await applyTrainingPayload(row.payload, "replace");
      else if (key === "nutrition") applyNutritionPayload(row.payload, "replace");
      else if (key === "focus") applyFocusPayload(row.payload, "replace");
      else if (key === "ai") applyAiPayload(row.payload, "replace");
    } else if (mode === "local" && key === "focus") {
      // Focus profiles are small; this-device wins leaves local in place.
    }
  }

  const meta = loadSyncMeta();
  meta.firstSyncDone = true;
  meta.lastSyncedAt = new Date().toISOString();
  saveSyncMeta(meta);

  const pushed = await Promise.all(
    ALL_KEYS.map((key) =>
      pushState(key, { skipRemoteMerge: mode === "local" }).catch(() => false),
    ),
  );
  return {
    ok: true,
    message:
      mode === "merge"
        ? "Merged cloud and device data."
        : mode === "cloud"
          ? "Cloud data is now on this device."
          : "This device's data replaced the cloud copy.",
    pushed: pushed.filter(Boolean).length,
  };
}

/** Called on auth restore. First sync on a fresh device is left to the UI. */
export async function initializeSync(): Promise<"choice" | "synced" | "offline"> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return "offline";
  const { user } = await currentUser();
  if (!user) return "offline";
  if (!loadSyncMeta().firstSyncDone) {
    if (await hasRemoteState()) return "choice";
    const meta = loadSyncMeta();
    meta.firstSyncDone = true;
    saveSyncMeta(meta);
  }
  await syncNow();
  return "synced";
}

export async function syncNow(): Promise<{ ok: boolean; message: string }> {
  if (syncPaused) return { ok: false, message: "Sync paused." };
  const { client, user } = await currentUser();
  if (!client) return { ok: false, message: "Supabase not configured." };
  if (!user) return { ok: false, message: "Sign in first." };
  if (typeof navigator !== "undefined" && !navigator.onLine) return { ok: false, message: "Offline — changes stay on this device and will sync later." };

  const meta = loadSyncMeta();
  if (!meta.firstSyncDone) {
    // Default path is a safe merge rather than overwriting either side.
    await resolveInitialSync("merge");
    return { ok: true, message: "Cloud and device data merged." };
  }

  await pullState().catch(() => {});
  let pushed = 0;
  for (const key of ALL_KEYS) {
    const ok = await pushState(key).catch(() => false);
    if (ok) pushed += 1;
  }
  const next = loadSyncMeta();
  next.lastSyncedAt = new Date().toISOString();
  saveSyncMeta(next);
  return { ok: true, message: `Synced ${pushed}/${ALL_KEYS.length} state keys.` };
}

export async function getCachedPayload<T>(key: string): Promise<T | null> {
  return idbGet<T>(key);
}

export async function setCachedPayload(key: string, payload: unknown) {
  await idbSet(key, payload);
}

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface SyncSettings {
  url: string;
  anonKey: string;
  overrideEnabled: boolean;
}

const SYNC_SETTINGS_KEY = "apex.sync.settings.v1";

export function loadSyncSettings(): SyncSettings {
  if (typeof window === "undefined") return { url: "", anonKey: "", overrideEnabled: false };
  try {
    const raw = localStorage.getItem(SYNC_SETTINGS_KEY);
    if (!raw) return { url: "", anonKey: "", overrideEnabled: false };
    const parsed = JSON.parse(raw);
    return {
      url: String(parsed?.url ?? ""),
      anonKey: String(parsed?.anonKey ?? ""),
      overrideEnabled: Boolean(parsed?.overrideEnabled),
    };
  } catch {
    return { url: "", anonKey: "", overrideEnabled: false };
  }
}

export function saveSyncSettings(settings: SyncSettings) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SYNC_SETTINGS_KEY, JSON.stringify(settings));
}

export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const override = loadSyncSettings();
  if (override.overrideEnabled && override.url.trim() && override.anonKey.trim()) {
    return { url: override.url.trim(), anonKey: override.anonKey.trim() };
  }
  return { url: envUrl.trim(), anonKey: envKey.trim() };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return cfg.url.length > 0 && cfg.anonKey.length > 0;
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = "";

export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const key = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedKey === key) return cachedClient;
  try {
    cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    cachedKey = key;
    return cachedClient;
  } catch {
    return null;
  }
}

export function clearSupabaseClientCache() {
  cachedClient = null;
  cachedKey = "";
}

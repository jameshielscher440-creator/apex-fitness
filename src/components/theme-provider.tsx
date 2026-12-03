"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  SETTINGS_EVENT,
  readSettings,
  sanitizeSettings,
  writeSettings,
  type AppSettings,
  type ThemeMode,
} from "@/lib/settings";
import { queuePush } from "@/lib/sync-engine";

export type ResolvedTheme = "dark" | "light";

const THEME_COLORS: Record<ResolvedTheme, string> = { dark: "#0B0B0C", light: "#FFFFFF" };

function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === "system") return systemPrefersDark() ? "dark" : "light";
  return mode;
}

function applyTheme(mode: ThemeMode, accent: AppSettings["accent"], density: AppSettings["density"]) {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(mode);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-accent", accent);
  root.setAttribute("data-density", density);
  root.classList.toggle("dark", resolved === "dark");
  root.classList.toggle("light", resolved === "light");
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  const color = THEME_COLORS[resolved];
  if (meta) meta.setAttribute("content", color);
  else {
    const tag = document.createElement("meta");
    tag.name = "theme-color";
    tag.content = color;
    document.head.appendChild(tag);
  }
}

/* ------------------------------------------------------------------ */
/* Settings context                                                    */
/* ------------------------------------------------------------------ */

interface SettingsContextValue {
  settings: AppSettings;
  update: (patch: Partial<AppSettings>) => void;
  replace: (next: AppSettings) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => sanitizeSettings(null));

  useEffect(() => {
    setSettings(readSettings());
  }, []);

  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<AppSettings>).detail;
      if (detail) setSettings(sanitizeSettings(detail));
      else setSettings(readSettings());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== "apex.settings.v1") return;
      setSettings(readSettings());
    };
    window.addEventListener(SETTINGS_EVENT, onChanged as EventListener);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, onChanged as EventListener);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((current) => {
      const next = sanitizeSettings({ ...current, ...patch, updatedAt: new Date().toISOString() });
      writeSettings(next);
      applyTheme(next.theme, next.accent, next.density);
      try {
        queuePush("settings");
      } catch {
        // sync optional
      }
      return next;
    });
  }, []);

  const replace = useCallback((next: AppSettings) => {
    const sanitized = sanitizeSettings(next);
    setSettings(sanitized);
    writeSettings(sanitized);
    applyTheme(sanitized.theme, sanitized.accent, sanitized.density);
    try {
      queuePush("settings");
    } catch {
      // sync optional
    }
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({ settings, update, replace }),
    [settings, update, replace],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* Theme                                                               */
/* ------------------------------------------------------------------ */

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  accent: AppSettings["accent"];
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AppSettings["accent"]) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { settings, update } = useSettings();
  const resolved = resolveTheme(settings.theme);

  useEffect(() => {
    applyTheme(settings.theme, settings.accent, settings.density);
  }, [settings.theme, settings.accent, settings.density]);

  useEffect(() => {
    if (settings.theme !== "system" || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(settings.theme, settings.accent, settings.density);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [settings.theme, settings.accent, settings.density]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: settings.theme,
      resolved,
      accent: settings.accent,
      setMode: (mode: ThemeMode) => update({ theme: mode }),
      setAccent: (accent) => update({ accent }),
    }),
    [settings.theme, settings.accent, resolved, update],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  CookingPot,
  Dumbbell,
  Flame,
  LayoutDashboard,
  Layers3,
  Menu,
  Salad,
  Scale,
  Settings,
  Sparkles,
  HeartPulse,
  Target,
  Wrench,
  X,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { AiAssistantDrawer } from "@/components/ai-assistant-drawer";
import { SyncStatusBadge } from "@/components/sync-status-badge";
import { cn } from "@/lib/utils";
import { useApex } from "@/components/apex-provider";
import { lockBodyScroll } from "@/lib/scroll-lock";

const training = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/training/focus", label: "Focus & Splits", icon: Target },
  { href: "/training/ai-split", label: "AI Split", icon: Bot },
  { href: "/training/tools", label: "Tools", icon: Wrench },
  { href: "/training/readiness", label: "Readiness", icon: HeartPulse },
  { href: "/training/science", label: "Science", icon: BookOpen },
  { href: "/programs", label: "Splits & Programs", icon: Layers3 },
  { href: "/exercises", label: "Exercises", icon: Dumbbell },
  { href: "/analytics", label: "Volume & Strength", icon: BarChart3 },
  { href: "/history", label: "History", icon: CalendarDays },
];

const nutrition = [
  { href: "/nutrition", label: "Today", icon: Salad },
  { href: "/nutrition/trends", label: "Trend & Energy", icon: Scale },
  { href: "/nutrition/coach", label: "Weekly Check-in", icon: Sparkles },
  { href: "/nutrition/foods", label: "Food & Recipes", icon: CookingPot },
  { href: "/nutrition/science", label: "Nutrition Science", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];

const sections = [
  { key: "training", label: "Training", href: "/", icon: Dumbbell },
  { key: "nutrition", label: "Nutrition", href: "/nutrition", icon: Salad },
  { key: "overview", label: "Overview", href: "/overview", icon: LayoutDashboard },
];

const mobileTabs = [
  { href: "/", label: "Home", icon: LayoutDashboard, active: (pathname: string) => pathname === "/" },
  { href: "/programs", label: "Programs", icon: Layers3, active: (pathname: string) => pathname.startsWith("/programs") },
  { href: "/nutrition/foods", label: "Food", icon: CookingPot, active: (pathname: string) => pathname.startsWith("/nutrition") },
  { href: "/training/ai-split", label: "AI Split", icon: Bot, active: (pathname: string) => pathname.startsWith("/training/ai-split") },
  { href: "/settings", label: "Settings", icon: Settings, active: (pathname: string) => pathname.startsWith("/settings") },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/nutrition") return pathname === "/nutrition";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function activeSection(pathname: string) {
  if (pathname.startsWith("/nutrition") || pathname === "/trends" || pathname === "/coach" || pathname === "/foods") return "nutrition";
  if (pathname === "/overview") return "overview";
  return "training";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { state, discardSession } = useApex();

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const release = lockBodyScroll();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      release();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  if (pathname.startsWith("/session/")) {
    return <>{children}</>;
  }

  const activeSession = state.sessions.find((s) => !s.completedAt) ?? null;

  const section = activeSection(pathname);

  return (
    <div className="min-h-dvh w-full min-w-0 [overflow-x:clip]">
      {/* Unsaved/active session banner */}
      {activeSession ? (
        <div className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-edge bg-panel px-3 py-1.5 text-[11px] pt-[env(safe-area-inset-top)]">
          <span className="h-1.5 w-1.5 rounded-full bg-ink" />
          <span className="font-medium text-ink">Workout in Progress</span>
          <span className="text-muted">· {activeSession.name}</span>
          <Link href={`/session/live?session=${activeSession.id}`} className="rounded-md border border-edge px-2 py-0.5 font-semibold text-ink hover:bg-raised">Resume</Link>
          <button
            type="button"
            onClick={() => { if (window.confirm("Discard Workout? All sets logged in this session will be permanently erased.")) { discardSession(activeSession.id); } }}
            className="rounded-md border border-danger/40 px-2 py-0.5 font-semibold text-danger hover:bg-danger/10"
          >
            Discard
          </button>
        </div>
      ) : null}
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] flex-col border-r border-edge bg-canvas/85 backdrop-blur-xl lg:flex">
        <div className="px-6 pb-5 pt-7">
          <Brand />
        </div>

        {/* Section switcher */}
        <div className="mx-3 grid grid-cols-3 gap-1 rounded-xl border border-edge bg-panel-2 p-1">
          {sections.map((item) => {
            const active = section === item.key;
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg px-1.5 py-2 text-[10px] font-semibold transition",
                  active ? "bg-raised text-ink" : "text-faint hover:bg-raised hover:text-muted"
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-ink" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
                {item.label}
              </Link>
            );
          })}
        </div>

        <nav className="mt-5 flex-1 space-y-6 overflow-y-auto px-3" aria-label="Primary">
          <div>
            <p className="eyebrow mb-2 px-3">Training</p>
            <ul className="space-y-1">
              {training.map((item) => {
                const active = isActivePath(pathname, item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("nav-item", active && "nav-item-active")}>
                      <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-ink opacity-0 transition-opacity", active && "opacity-100")} />
                      <Icon className={cn("h-[18px] w-[18px] transition-colors", active ? "text-ink" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="eyebrow mb-2 px-3">Nutrition</p>
            <ul className="space-y-1">
              {nutrition.map((item) => {
                const active = isActivePath(pathname, item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("nav-item", active && "nav-item-active")}>
                      <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-ink opacity-0 transition-opacity", active && "opacity-100")} />
                      <Icon className={cn("h-[18px] w-[18px] transition-colors", active ? "text-ink" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="eyebrow mb-2 px-3">Insight</p>
            <ul className="space-y-1">
              <li>
                <Link href="/overview" aria-current={pathname === "/overview" ? "page" : undefined} className={cn("nav-item", pathname === "/overview" && "nav-item-active")}>
                  <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-ink opacity-0 transition-opacity", pathname === "/overview" && "opacity-100")} />
                  <Flame className={cn("h-[18px] w-[18px] transition-colors", pathname === "/overview" ? "text-ink" : "text-faint")} strokeWidth={pathname === "/overview" ? 2.2 : 1.9} />
                  Overview / Readiness
                </Link>
              </li>
            </ul>
          </div>

          <div className="my-7 h-px bg-raised" />
          <SyncStatusBadge />
        </nav>

        <div className="p-4">
          <p className="px-1 font-mono text-[9px] uppercase tracking-[0.16em] text-faint">Apex · v1.0</p>
        </div>
      </aside>

      <AiAssistantDrawer />

      {/* Mobile header */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-edge bg-canvas/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <div className="flex h-[60px] w-full min-w-0 items-center gap-2 px-3 sm:px-4">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="btn-icon h-9 w-9 shrink-0"
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <Brand compact />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href="/settings"
              aria-label="Settings and cloud sync"
              className={cn(
                "btn-icon h-9 w-9",
                pathname.startsWith("/settings") && "border-ink bg-raised text-ink"
              )}
            >
              <Settings className="h-4 w-4" />
            </Link>
            <SyncStatusBadge compact />
          </div>
        </div>
      </header>

      {/* Mobile navigation drawer */}
      {menuOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />
          <aside
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="absolute inset-y-0 left-0 flex w-[min(86vw,340px)] max-w-full flex-col border-r border-edge bg-canvas pl-[env(safe-area-inset-left)] shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-edge px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top))]">
              <Brand compact />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-faint transition hover:bg-raised hover:text-ink"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-edge bg-panel-2 p-1">
                {sections.map((item) => {
                  const active = section === item.key;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-lg px-1.5 py-2 text-[10px] font-semibold transition",
                        active ? "bg-raised text-ink" : "text-faint hover:bg-raised hover:text-muted"
                      )}
                    >
                      <Icon className={cn("h-4 w-4", active ? "text-ink" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>

              <div className="mt-5">
                <p className="eyebrow mb-2 px-3">Training</p>
                <ul className="space-y-1">
                  {training.map((item) => {
                    const active = isActivePath(pathname, item.href);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setMenuOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={cn("nav-item", active && "nav-item-active")}
                        >
                          <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-ink opacity-0", active && "opacity-100")} />
                          <Icon className={cn("h-[18px] w-[18px]", active ? "text-ink" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="mt-5">
                <p className="eyebrow mb-2 px-3">Nutrition</p>
                <ul className="space-y-1">
                  {nutrition.map((item) => {
                    const active = isActivePath(pathname, item.href);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setMenuOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={cn("nav-item", active && "nav-item-active")}
                        >
                          <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-ink opacity-0", active && "opacity-100")} />
                          <Icon className={cn("h-[18px] w-[18px]", active ? "text-ink" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  window.dispatchEvent(new CustomEvent("apex:open-assistant"));
                }}
                className="nav-item mt-5 w-full text-left"
              >
                <Bot className="h-[18px] w-[18px] text-accent" strokeWidth={2} />
                <span className="min-w-0 flex-1">APEX Assistant</span>
              </button>

              <Link
                href="/settings"
                onClick={() => setMenuOpen(false)}
                className={cn("nav-item mt-1", pathname.startsWith("/settings") && "nav-item-active")}
              >
                <Settings className={cn("h-[18px] w-[18px]", pathname.startsWith("/settings") ? "text-ink" : "text-faint")} strokeWidth={2} />
                <span className="min-w-0 flex-1">Settings &amp; Cloud Sync</span>
              </Link>

              <div className="my-5 h-px bg-raised" />
              <SyncStatusBadge />
              <p className="mt-4 px-1 font-mono text-[9px] uppercase tracking-[0.16em] text-faint">Apex · v1.0</p>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 lg:pl-[268px]">
        <main className="mx-auto min-h-dvh w-full min-w-0 max-w-[1320px] px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-[calc(84px+env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pb-12 lg:pt-9">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav: five quick destinations; the drawer covers everything else. */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-canvas/92 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-2xl lg:hidden"
      >
        <ul className="grid h-[64px] grid-cols-5">
          {mobileTabs.map((item) => {
            const active = item.active(pathname);
            const Icon = item.icon;
            return (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="group flex h-full min-w-0 flex-col items-center justify-center gap-1 px-1"
                >
                  <span className={cn("grid h-8 w-11 max-w-full place-items-center rounded-lg transition-all", active ? "bg-raised text-ink" : "text-faint")}>
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.9} />
                  </span>
                  <span className={cn("max-w-full truncate text-[8.5px] font-medium uppercase tracking-[0.08em] transition-colors", active ? "text-ink" : "text-faint")}>
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

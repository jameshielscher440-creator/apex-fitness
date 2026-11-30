"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  CookingPot,
  Database,
  Dumbbell,
  Flame,
  LayoutDashboard,
  Layers3,
  Salad,
  Scale,
  Settings,
  Sparkles,
  HeartPulse,
  Target,
  Wrench,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { AiAssistantDrawer } from "@/components/ai-assistant-drawer";
import { cn } from "@/lib/utils";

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

  if (pathname.startsWith("/session/")) {
    return <>{children}</>;
  }

  const section = activeSection(pathname);

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] flex-col border-r border-white/[0.055] bg-[#0b0d10]/85 backdrop-blur-xl lg:flex">
        <div className="px-6 pb-5 pt-7">
          <Brand />
        </div>

        {/* Section switcher */}
        <div className="mx-3 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.06] bg-white/[0.018] p-1">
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
                  active ? "bg-white/[0.07] text-ink" : "text-faint hover:bg-white/[0.04] hover:text-muted"
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-accent" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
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
                      <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-accent opacity-0 transition-opacity", active && "opacity-100")} />
                      <Icon className={cn("h-[18px] w-[18px] transition-colors", active ? "text-accent" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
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
                      <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-emerald-400 opacity-0 transition-opacity", active && "opacity-100")} />
                      <Icon className={cn("h-[18px] w-[18px] transition-colors", active ? "text-emerald-300" : "text-faint")} strokeWidth={active ? 2.2 : 1.9} />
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
                  <span className={cn("absolute left-0 h-4 w-[2px] rounded-r-full bg-violet-400 opacity-0 transition-opacity", pathname === "/overview" && "opacity-100")} />
                  <Flame className={cn("h-[18px] w-[18px] transition-colors", pathname === "/overview" ? "text-violet-300" : "text-faint")} strokeWidth={pathname === "/overview" ? 2.2 : 1.9} />
                  Overview / Readiness
                </Link>
              </li>
            </ul>
          </div>

          <div className="my-7 h-px bg-white/[0.055]" />
          <div className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Local-first</span>
              <Database className="ml-auto h-3.5 w-3.5 text-faint" />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-faint">
              Training in SQLite · Nutrition in local storage. No account, no sync queue.
            </p>
          </div>
        </nav>

        <div className="p-4">
          <p className="px-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/20">Apex · v1.0</p>
        </div>
      </aside>

      <AiAssistantDrawer />

      {/* Mobile header */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-[60px] items-center justify-between border-b border-white/[0.055] bg-[#0b0d10]/85 px-4 backdrop-blur-xl lg:hidden">
        <Brand compact />
        <span className="chip border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Local
        </span>
      </header>

      <div className="lg:pl-[268px]">
        <main className="mx-auto min-h-dvh w-full max-w-[1320px] px-4 pb-28 pt-[84px] sm:px-6 lg:px-10 lg:pb-12 lg:pt-9">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav: three seamless sections */}
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] bg-[#0b0d10]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl lg:hidden">
        <ul className="grid h-[64px] grid-cols-3">
          {sections.map((item) => {
            const active = section === item.key;
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <Link href={item.href} aria-current={active ? "page" : undefined} className="group flex h-full flex-col items-center justify-center gap-1.5">
                  <span className={cn("grid h-8 w-12 place-items-center rounded-lg transition-all", active ? "bg-accent/10 text-accent" : "text-faint")}>
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.9} />
                  </span>
                  <span className={cn("text-[9px] font-medium uppercase tracking-[0.1em] transition-colors", active ? "text-ink" : "text-faint")}>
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

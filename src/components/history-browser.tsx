"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  List,
  Layers3,
  Trophy,
  Weight,
  Trash2,
} from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { toast } from "@/components/toast";
import type { SessionSummary } from "@/lib/types";
import {
  cn,
  dateKey,
  formatDuration,
  formatMonthYear,
  formatTonnage,
  relativeDayLabel,
} from "@/lib/utils";

type View = "list" | "calendar";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function sessionDate(session: SessionSummary) {
  return new Date(session.completedAt ?? session.startedAt);
}

function SessionRow({ session }: { session: SessionSummary }) {
  const date = sessionDate(session);
  const { deleteSession } = useApex();
  return (
    <div className="group flex items-center gap-1 rounded-xl border border-transparent px-1 py-1 transition hover:border-edge-strong hover:bg-panel-2">
    <Link
      href={`/history/view?id=${session.id}`}
      className="flex min-w-0 flex-1 items-center gap-3.5 px-1 py-2 sm:px-2"
    >
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-edge bg-panel-2 font-mono">
        <span className="text-[15px] font-medium leading-none text-ink">
          {date.getDate()}
        </span>
        <span className="mt-0.5 text-[8px] uppercase tracking-wider text-faint">
          {new Intl.DateTimeFormat("en-US", { month: "short" }).format(date)}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-[13.5px] font-medium text-ink">
            {session.name}
          </p>
          {session.prCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-1.5 py-0.5 font-mono text-[8px] font-medium uppercase tracking-wider text-amber-200">
              <Trophy className="h-2.5 w-2.5" />
              {session.prCount} PR{session.prCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-faint">
          {relativeDayLabel(date)}
          {session.focus ? ` · ${session.focus}` : ""}
        </p>
      </div>

      <div className="hidden shrink-0 items-center gap-5 sm:flex">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tabular-nums text-muted">
          <Clock className="h-3 w-3 text-faint" />
          {formatDuration(session.durationSeconds)}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tabular-nums text-muted">
          <Layers3 className="h-3 w-3 text-faint" />
          {session.workingSets}
        </span>
        <span className="inline-flex w-20 items-center justify-end gap-1.5 font-mono text-[10px] tabular-nums text-muted">
          <Weight className="h-3 w-3 text-faint" />
          {formatTonnage(session.tonnage).replace(" kg", "")}
        </span>
      </div>
      <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted sm:hidden">
        {formatTonnage(session.tonnage)}
      </span>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-faint transition group-hover:text-accent" />
    </Link>
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault(); event.stopPropagation();
          if (!window.confirm("Delete this workout from History? All sets, volume, and PRs from this session will be removed.")) return;
          const result = deleteSession(session.id);
          if (!result.ok) { toast(result.error ?? "Could not delete workout.", "error"); return; }
          toast("Workout deleted", "success");
        }}
        className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-edge text-muted transition hover:border-danger hover:bg-danger/10 hover:text-danger"
        aria-label={`Delete workout ${session.name}`}
        title="Delete workout"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function HistoryBrowser({ sessions }: { sessions: SessionSummary[] }) {
  const [view, setView] = useState<View>("list");
  const latest = sessions[0] ? sessionDate(sessions[0]) : new Date();
  const [month, setMonth] = useState(
    () => new Date(latest.getFullYear(), latest.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(() =>
    sessions[0] ? dateKey(sessionDate(sessions[0])) : null
  );

  const byDay = useMemo(() => {
    const map = new Map<string, SessionSummary[]>();
    for (const session of sessions) {
      const key = dateKey(sessionDate(session));
      const list = map.get(key) ?? [];
      list.push(session);
      map.set(key, list);
    }
    return map;
  }, [sessions]);

  const grouped = useMemo(() => {
    const map = new Map<string, SessionSummary[]>();
    for (const session of sessions) {
      const key = monthKey(sessionDate(session));
      const list = map.get(key) ?? [];
      list.push(session);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [sessions]);

  const calendar = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const first = new Date(year, monthIndex, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const cells: Array<{
      date: Date | null;
      key: string | null;
      isToday: boolean;
      sessions: SessionSummary[];
    }> = [];
    const todayKey = dateKey(new Date());
    for (let i = 0; i < offset; i++) {
      cells.push({ date: null, key: null, isToday: false, sessions: [] });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, monthIndex, day);
      const key = dateKey(date);
      cells.push({
        date,
        key,
        isToday: key === todayKey,
        sessions: byDay.get(key) ?? [],
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ date: null, key: null, isToday: false, sessions: [] });
    }
    return cells;
  }, [byDay, month]);

  const selectedSessions = selectedKey ? (byDay.get(selectedKey) ?? []) : [];
  const selectedLabel = selectedKey
    ? new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }).format(new Date(`${selectedKey}T12:00:00`))
    : null;

  function shiftMonth(delta: number) {
    setMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge p-4 sm:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView("list")}
            aria-pressed={view === "list"}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium transition",
              view === "list"
                ? "bg-raised text-ink"
                : "text-faint hover:text-muted"
            )}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
          <button
            type="button"
            onClick={() => setView("calendar")}
            aria-pressed={view === "calendar"}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium transition",
              view === "calendar"
                ? "bg-raised text-ink"
                : "text-faint hover:text-muted"
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Calendar
          </button>
        </div>
        {view === "calendar" ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="btn-icon h-8 w-8"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[126px] text-center font-mono text-[11px] font-medium text-ink">
              {formatMonthYear(month)}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="btn-icon h-8 w-8"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <p className="font-mono text-[9px] uppercase tracking-wider text-faint">
            {sessions.length} completed sessions
          </p>
        )}
      </div>

      {view === "list" ? (
        grouped.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Dumbbell className="mx-auto h-6 w-6 text-faint" />
            <p className="mt-3 text-sm font-medium text-ink">No sessions yet</p>
            <p className="mt-1 text-xs text-faint">
              Finish a workout and it will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-edge">
            {grouped.map(([key, monthSessions]) => (
              <div key={key} className="p-2 sm:p-3">
                <p className="px-2 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-faint sm:px-3">
                  {new Intl.DateTimeFormat("en-US", {
                    month: "long",
                    year: "numeric",
                  }).format(sessionDate(monthSessions[0]))}
                  <span className="ml-2 text-faint">
                    {monthSessions.length} sessions
                  </span>
                </p>
                {monthSessions.map((session) => (
                  <SessionRow key={session.id} session={session} />
                ))}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="p-4 sm:p-5">
          <div className="mx-auto max-w-2xl">
            <div className="mb-3 flex items-center justify-end gap-4 font-mono text-[8px] uppercase tracking-wider text-faint">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-accent" />
                Session
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-amber-300" />
                PR day
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="pb-2 text-center font-mono text-[8px] uppercase tracking-wider text-faint"
                >
                  {day}
                </div>
              ))}
              {calendar.map((cell, index) => {
                if (!cell.date) {
                  return <div key={`empty-${index}`} className="aspect-square" />;
                }
                const hasSessions = cell.sessions.length > 0;
                const isSelected = cell.key === selectedKey;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedKey(cell.key)}
                    aria-pressed={isSelected}
                    aria-label={
                      hasSessions
                        ? `${cell.key} — ${cell.sessions.length} session${cell.sessions.length === 1 ? "" : "s"}`
                        : cell.key ?? undefined
                    }
                    className={cn(
                      "group relative flex aspect-square flex-col items-center justify-center rounded-lg border text-center transition",
                      isSelected
                        ? "border-accent/40 bg-accent/[0.08]"
                        : "border-transparent hover:border-edge-strong hover:bg-panel-2",
                      cell.isToday && !isSelected && "border-edge"
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-[11px] tabular-nums",
                        isSelected
                          ? "text-ink"
                          : hasSessions
                            ? "text-ink/90"
                            : "text-faint"
                      )}
                    >
                      {cell.date.getDate()}
                    </span>
                    {hasSessions && (
                      <span className="mt-1 flex items-center gap-0.5">
                        {cell.sessions.slice(0, 3).map((session) => (
                          <span
                            key={session.id}
                            className={cn(
                              "h-1 w-1 rounded-full",
                              session.prCount > 0 ? "bg-amber-300" : "bg-accent"
                            )}
                          />
                        ))}
                      </span>
                    )}
                    {cell.isToday && (
                      <span className="absolute inset-x-0 -bottom-px mx-auto h-px w-3 bg-accent/60" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 border-t border-edge pt-4">
            {selectedLabel && (
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                {selectedLabel}
              </p>
            )}
            {selectedSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-edge px-4 py-8 text-center">
                <p className="text-[12px] text-faint">
                  Rest day — no session logged.
                </p>
              </div>
            ) : (
              <div>
                {selectedSessions.map((session) => (
                  <SessionRow key={session.id} session={session} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

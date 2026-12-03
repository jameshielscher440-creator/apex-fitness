"use client";

import { useEffect, useRef } from "react";
import { CalendarDays } from "lucide-react";
import { useApp } from "./app-provider";
import { cn } from "./ui";
import {
  formatDate,
  formatMonthYear,
  fromDateKey,
  getLastNDates,
  todayKey,
} from "@/lib/nutrition/dates";

export function DateStrip() {
  const { state, selectedDate, setSelectedDate } = useApp();
  const selectedRef = useRef<HTMLButtonElement>(null);
  const dates = getLastNDates(14);
  const today = todayKey();
  const loggedDates = new Set(state.entries.map((entry) => entry.date));
  const weighInDates = new Set(state.weighIns.map((weighIn) => weighIn.date));

  useEffect(() => {
    selectedRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [selectedDate]);

  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between px-0.5">
        <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">
          {formatMonthYear(selectedDate)}
          {selectedDate !== today ? (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="ml-2 text-muted transition hover:text-ink"
            >
              Back to today
            </button>
          ) : null}
        </p>
        <label className="relative flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-edge bg-panel-2 px-2 text-[10px] font-medium text-muted transition hover:bg-raised hover:text-ink">
          <CalendarDays className="h-3 w-3" />
          Jump
          <input
            type="date"
            value={selectedDate}
            max={today}
            onChange={(event) => {
              if (event.target.value) setSelectedDate(event.target.value);
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Jump to a date"
          />
        </label>
      </div>
      <div className="scrollbar-hidden flex gap-1.5 overflow-x-auto pb-1">
        {dates.map((date) => {
          const selected = selectedDate === date;
          const todayDate = date === today;
          const hasEntries = loggedDates.has(date);
          const hasWeighIn = weighInDates.has(date);
          return (
            <button
              key={date}
              ref={selected ? selectedRef : undefined}
              type="button"
              onClick={() => setSelectedDate(date)}
              aria-pressed={selected}
              aria-label={formatDate(date, "EEEE, MMMM d")}
              className={cn(
                "group relative flex h-[54px] min-w-[45px] flex-1 flex-col items-center justify-center gap-1 rounded-xl border text-center transition-all duration-150",
                selected
                  ? "border-ink bg-ink text-canvas shadow-[0_6px_24px_-12px_rgba(0,0,0,0.4)]"
                  : "border-edge bg-panel-2 text-muted hover:border-edge-strong hover:bg-raised",
              )}
            >
              <span
                className={cn(
                  "text-[9px] font-medium uppercase tracking-[0.06em]",
                  selected ? "text-canvas" : todayDate ? "text-ink" : "text-faint",
                )}
              >
                {todayDate ? "Today" : formatDate(date, "EEE")}
              </span>
              <span
                className={cn(
                  "tabular text-[15px] font-semibold leading-none tracking-[-0.02em]",
                  selected ? "text-canvas" : "text-ink",
                )}
              >
                {formatDate(date, "d")}
              </span>
              <span className="absolute bottom-1.5 flex gap-0.5">
                {hasEntries ? (
                  <span
                    className={cn("h-[3px] w-[3px] rounded-full", selected ? "bg-canvas/70" : "bg-muted")}
                  />
                ) : null}
                {hasWeighIn ? (
                  <span
                    className={cn("h-[3px] w-[3px] rounded-full", selected ? "bg-canvas/70" : "bg-positive")}
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

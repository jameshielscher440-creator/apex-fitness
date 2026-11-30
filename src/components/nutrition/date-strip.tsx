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
        <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-600">
          {formatMonthYear(selectedDate)}
          {selectedDate !== today ? (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="ml-2 text-violet-300 transition hover:text-violet-200"
            >
              Back to today
            </button>
          ) : null}
        </p>
        <label className="relative flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2 text-[10px] font-medium text-zinc-500 transition hover:bg-white/[0.05] hover:text-zinc-300">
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
                  ? "border-violet-300/60 bg-violet-400 text-[#14131a] shadow-[0_6px_24px_-8px_rgba(167,139,250,0.55)]"
                  : "border-white/[0.055] bg-white/[0.018] text-zinc-500 hover:border-white/[0.11] hover:bg-white/[0.04]",
              )}
            >
              <span
                className={cn(
                  "text-[9px] font-medium uppercase tracking-[0.06em]",
                  selected ? "text-[#2b2542]" : todayDate ? "text-violet-300/80" : "text-zinc-600",
                )}
              >
                {todayDate ? "Today" : formatDate(date, "EEE")}
              </span>
              <span
                className={cn(
                  "tabular text-[15px] font-semibold leading-none tracking-[-0.02em]",
                  selected ? "text-[#121118]" : "text-zinc-300",
                )}
              >
                {formatDate(date, "d")}
              </span>
              <span className="absolute bottom-1.5 flex gap-0.5">
                {hasEntries ? (
                  <span
                    className={cn("h-[3px] w-[3px] rounded-full", selected ? "bg-[#2b2542]/70" : "bg-violet-300/50")}
                  />
                ) : null}
                {hasWeighIn ? (
                  <span
                    className={cn("h-[3px] w-[3px] rounded-full", selected ? "bg-[#2b2542]/70" : "bg-emerald-300/40")}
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

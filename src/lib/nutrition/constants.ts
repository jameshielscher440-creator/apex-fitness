import type { MealSlot } from "./types";

export const MEAL_SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snacks"];

export const WEEKDAYS = [
  { value: 1, label: "Mon", full: "Monday" },
  { value: 2, label: "Tue", full: "Tuesday" },
  { value: 3, label: "Wed", full: "Wednesday" },
  { value: 4, label: "Thu", full: "Thursday" },
  { value: 5, label: "Fri", full: "Friday" },
  { value: 6, label: "Sat", full: "Saturday" },
  { value: 0, label: "Sun", full: "Sunday" },
];

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: "Sedentary", detail: "Desk work, little movement" },
  { value: 1.375, label: "Lightly active", detail: "1–3 workouts per week" },
  { value: 1.5, label: "Moderately active", detail: "3–5 workouts per week" },
  { value: 1.65, label: "Very active", detail: "6–7 hard sessions per week" },
  { value: 1.8, label: "Extremely active", detail: "Physical job + training" },
];

export const COACHING_MODES = [
  {
    value: "coached",
    label: "Coached",
    short: "Coach",
    detail: "Trendline updates your targets automatically after each weekly check-in.",
  },
  {
    value: "collaborative",
    label: "Collaborative",
    short: "Collab",
    detail: "Review the recommendation, then choose whether to apply it.",
  },
  {
    value: "manual",
    label: "Manual",
    short: "Manual",
    detail: "Use the analytics and set every target yourself. Nothing changes automatically.",
  },
] as const;

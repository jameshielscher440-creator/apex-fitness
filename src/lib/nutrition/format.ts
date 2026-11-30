export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(value);
}

export function formatCompact(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  }
  return String(Math.round(value));
}

export function formatKg(value: number | null | undefined, unit: "kg" | "lb" = "kg"): string {
  if (value == null || Number.isNaN(value)) return "—";
  const converted = unit === "lb" ? value * 2.20462 : value;
  return `${converted.toFixed(1)} ${unit}`;
}

export function kgToDisplay(kg: number, unit: "kg" | "lb"): number {
  return unit === "lb" ? kg * 2.20462 : kg;
}

export function displayToKg(value: number, unit: "kg" | "lb"): number {
  return unit === "lb" ? value / 2.20462 : value;
}

export function signed(value: number, decimals = 0): string {
  const rounded = round(value, decimals);
  if (rounded === 0) return "0";
  return `${rounded > 0 ? "+" : ""}${formatNumber(rounded, decimals)}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

export function pct(value: number, target: number): number {
  if (!target) return 0;
  return (value / target) * 100;
}

export function uid(prefix = "id"): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

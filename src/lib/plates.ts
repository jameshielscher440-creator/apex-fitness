export interface PlateResult {
  perSide: { weight: number; count: number }[];
  total: number;
  remainder: number;
}

export function calculatePlates(target: number, bar: number, increments: number[]): PlateResult {
  const perSideTarget = Math.max(0, (target - bar) / 2);
  const sorted = [...increments].sort((a, b) => b - a);
  const perSide: { weight: number; count: number }[] = [];
  let remaining = perSideTarget;
  for (const plate of sorted) {
    const count = Math.floor(remaining / plate);
    if (count > 0) {
      perSide.push({ weight: plate, count });
      remaining = Math.round((remaining - count * plate) * 1000) / 1000;
    }
  }
  const total = bar + perSide.reduce((s, p) => s + p.weight * p.count * 2, 0);
  return { perSide, total, remainder: Math.round(remaining * 1000) / 1000 };
}

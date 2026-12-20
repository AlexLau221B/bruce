import { addDays, dateKey } from './date';
import type { BodyPoint, DietRecord, WorkoutRecord } from './types';

export interface DietSummary {
  count: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  avgEnergy: number;
}

export interface WorkoutSummary {
  count: number;
  totalKcal: number;
  avgKcal: number;
}

/** Keep rows whose local date falls in the last `days` days, including today. */
export function filterByDays<T extends { date: Date }>(rows: readonly T[], today: Date, days: number): T[] {
  const cutoff = dateKey(addDays(today, -(days - 1)));
  return rows.filter((row) => dateKey(row.date) >= cutoff);
}

export function summarizeDiet(rows: readonly DietRecord[]): DietSummary {
  const count = rows.length;
  if (count === 0) return { count, avgProtein: 0, avgCarbs: 0, avgFat: 0, avgEnergy: 0 };
  const total = { protein: 0, carbs: 0, fat: 0, energy: 0 };
  for (const row of rows) {
    total.protein += row.protein;
    total.carbs += row.carbs;
    total.fat += row.fat;
    total.energy += row.energy;
  }
  return {
    count,
    avgProtein: Math.round(total.protein / count),
    avgCarbs: Math.round(total.carbs / count),
    avgFat: Math.round(total.fat / count),
    avgEnergy: Math.round(total.energy / count),
  };
}

export function summarizeWorkout(rows: readonly WorkoutRecord[]): WorkoutSummary {
  const count = rows.length;
  const totalKcal = rows.reduce((sum, row) => sum + row.kcal, 0);
  return { count, totalKcal, avgKcal: count === 0 ? 0 : Math.round(totalKcal / count) };
}

/** Weekly body points, newest at the end, restricted to the selected range. */
export function sliceBodyWindow(series: readonly BodyPoint[], weeks: number): BodyPoint[] {
  return series.slice(-weeks);
}

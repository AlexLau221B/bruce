/** Local-calendar date helpers shared by the sample data and the UI. */

export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function mondayOf(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7));
}

/** Sortable local date key, YYYY-MM-DD. */
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Parse a local YYYY-MM-DD key as local midnight (no UTC conversion). */
export function parseLocalDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function shortDate(date: Date): string {
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function shortDateYear(date: Date): string {
  return date.getFullYear() === new Date().getFullYear()
    ? shortDate(date)
    : `${date.getFullYear()}年${shortDate(date)}`;
}

export function fullDate(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 · ${WEEKDAYS[date.getDay()]}`;
}

export function compactDate(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

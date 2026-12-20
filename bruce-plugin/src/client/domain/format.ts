/** Number formatting helpers used by the tables, charts, and metric cards. */

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function fmtInt(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

/** Keep one decimal when one exists (manual Apple Watch values), otherwise use an integer. */
export function fmtNum(value: number): string {
  const rounded = round1(value);
  return Number.isInteger(rounded)
    ? fmtInt(rounded)
    : rounded.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

export function fmt1(value: number): string {
  return round1(value).toFixed(1);
}

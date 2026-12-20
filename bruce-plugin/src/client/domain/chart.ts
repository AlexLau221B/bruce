export interface NiceScale {
  lo: number;
  hi: number;
  ticks: number[];
}

/** A compact, human-readable 3–5 step scale for a single series. */
export function niceScale(min: number, max: number): NiceScale {
  if (!(max > min)) max = min + 1;
  const rough = (max - min) / 3;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const normalized = rough / magnitude;
  const step = magnitude * (normalized >= 7.5 ? 10 : normalized >= 3.5 ? 5 : normalized >= 1.5 ? 2 : 1);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  const count = Math.max(1, Math.round((hi - lo) / step));
  for (let i = 0; i <= count; i++) ticks.push(Number((lo + i * step).toFixed(6)));
  return { lo, hi, ticks };
}

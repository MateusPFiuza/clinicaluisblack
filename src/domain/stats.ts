export interface Descriptive {
  n: number;
  missing: number;
  mean: number | null;
  median: number | null;
  sd: number | null;
  min: number | null;
  max: number | null;
  q1: number | null;
  q3: number | null;
}

/** Quantil com interpolação linear (equivalente ao tipo 7 do R e ao padrão do NumPy). */
export function quantile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

export function describe(values: (number | null | undefined)[]): Descriptive {
  const v = values.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  const missing = values.length - v.length;
  const n = v.length;
  if (!n) return { n, missing, mean: null, median: null, sd: null, min: null, max: null, q1: null, q3: null };
  const s = [...v].sort((a, b) => a - b);
  const mean = v.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null; // desvio-padrão amostral
  const r = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);
  return {
    n, missing, mean: r(mean), median: r(quantile(s, 0.5)), sd: r(sd), min: s[0], max: s[n - 1],
    q1: r(quantile(s, 0.25)), q3: r(quantile(s, 0.75)),
  };
}

export function frequencies<T extends string>(values: T[]): { value: T; count: number; pct: number }[] {
  const m = new Map<T, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  const total = values.length || 1;
  return [...m.entries()]
    .map(([value, count]) => ({ value, count, pct: Math.round((count / total) * 1000) / 10 }))
    .sort((a, b) => b.count - a.count);
}

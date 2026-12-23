/** Pure chart geometry (no React): scales, ticks, date positions and bar paths. Unit-tested. */

export interface LinearScale {
  (v: number): number;
  domain: [number, number];
  range: [number, number];
}

export function linear(domain: [number, number], range: [number, number]): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  const f = ((v: number) => r0 + ((v - d0) / span) * (r1 - r0)) as LinearScale;
  f.domain = domain;
  f.range = range;
  return f;
}

/** A "nice" step (1, 2, 2.5 or 5 × 10^n) that splits `span` into about `count` parts. */
export function niceStep(span: number, count: number): number {
  if (!(span > 0) || count < 1) return 1;
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const m = raw / pow;
  const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
  return nice * pow;
}

/**
 * Round ticks covering [min, max]. A flat series (min === max) is padded so the line sits mid-chart instead of on
 * an edge. `pad` widens the domain first (e.g. 0.5 kg each side for weight).
 */
export function niceTicks(min: number, max: number, count = 4, pad = 0): number[] {
  let lo = min - pad;
  let hi = max + pad;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const step = niceStep(hi - lo, count);
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

const DAY_MS = 86_400_000;
const utc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
};

/** Whole days from `from` to `date` (YYYY-MM-DD). */
export const dayIndex = (from: string, date: string): number => Math.round((utc(date) - utc(from)) / DAY_MS);

/** Every date from `from` to `to`, inclusive. */
export function daysBetween(from: string, to: string): string[] {
  const n = dayIndex(from, to);
  const out: string[] = [];
  for (let i = 0; i <= n; i++) out.push(new Date(utc(from) + i * DAY_MS).toISOString().slice(0, 10));
  return out;
}

/** Index of the value in a sorted list nearest to `x`. */
export function nearestIndex(xs: readonly number[], x: number): number {
  if (!xs.length) return -1;
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i]! - x) < Math.abs(xs[best]! - x)) best = i;
  return best;
}

/** A column from the baseline up to `top`: square at the baseline, `r`-rounded at the data end. */
export function columnPath(x: number, width: number, top: number, baseline: number): string {
  const h = baseline - top;
  if (h <= 0) return '';
  const r = Math.min(4, width / 2, h);
  return [
    `M${x},${baseline}`,
    `V${top + r}`,
    `Q${x},${top} ${x + r},${top}`,
    `H${x + width - r}`,
    `Q${x + width},${top} ${x + width},${top + r}`,
    `V${baseline}`,
    'Z',
  ].join(' ');
}

/** Polyline path through points; gaps (null y) break the line. */
export function linePath(points: readonly { x: number; y: number | null }[]): string {
  let d = '';
  let pen = false;
  for (const p of points) {
    if (p.y === null) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${round(p.x)},${round(p.y)} `;
    pen = true;
  }
  return d.trim();
}

/** Closed area between an upper and a lower edge (the EMA uncertainty band). */
export function bandPath(points: readonly { x: number; low: number; high: number }[]): string {
  if (points.length < 2) return '';
  const top = points.map((p, i) => `${i ? 'L' : 'M'}${round(p.x)},${round(p.high)}`).join(' ');
  const bottom = [...points]
    .reverse()
    .map((p) => `L${round(p.x)},${round(p.low)}`)
    .join(' ');
  return `${top} ${bottom} Z`;
}

const round = (v: number) => Math.round(v * 10) / 10;

/** Monday-first week columns for a heatmap: each column is 7 slots (null = outside the range). */
export function weekColumns<T extends { localDate: string }>(days: readonly T[]): (T | null)[][] {
  if (!days.length) return [];
  const first = days[0]!.localDate;
  const weekday = (new Date(utc(first)).getUTCDay() + 6) % 7; // Monday = 0
  const slots: (T | null)[] = [...Array.from({ length: weekday }, () => null), ...days];
  while (slots.length % 7) slots.push(null);
  const cols: (T | null)[][] = [];
  for (let i = 0; i < slots.length; i += 7) cols.push(slots.slice(i, i + 7));
  return cols;
}

/**
 * Axis labels are positioned in fixed chart padding, so they grow with the user's text size only this far. Every
 * chart also offers "Show as table", whose text scales fully (WCAG 1.4.4 via an equivalent alternative).
 */
export const AXIS_TEXT_MAX = 1.25;

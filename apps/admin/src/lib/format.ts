/** Formatting for the dashboard. Times are shown in India time, where the team and users are. */
const TZ = 'Asia/Kolkata';

export const rupees = (paise: number | null | undefined, opts: { exact?: boolean } = {}) => {
  if (paise === null || paise === undefined) return '—';
  const r = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: opts.exact || !Number.isInteger(r) ? 2 : 0,
    minimumFractionDigits: opts.exact ? 2 : 0,
  }).format(r);
};

/** Micro-USD (the AI ledger's unit) as dollars. */
export const usd = (micro: number | null | undefined) => {
  if (micro === null || micro === undefined) return '—';
  const v = micro / 1_000_000;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: v < 1 ? 4 : 2,
  }).format(v);
};

export const num = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits }).format(n);

export const pct = (n: number | null | undefined, digits = 1) =>
  n === null || n === undefined ? '—' : `${num(n, digits)}%`;

export const dateTime = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(iso))
    : '—';

export const date = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: TZ }).format(
        new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso),
      )
    : '—';

export const time = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: TZ }).format(new Date(iso)) : '—';

/** "3 h ago", "in 12 min", for session and activity times. */
export function relative(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '—';
  const diff = Date.parse(iso) - now;
  const abs = Math.abs(diff);
  const units: [number, Intl.RelativeTimeFormatUnit][] = [
    [86_400_000, 'day'],
    [3_600_000, 'hour'],
    [60_000, 'minute'],
  ];
  const fmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [ms, unit] of units) if (abs >= ms) return fmt.format(Math.round(diff / ms), unit);
  return 'just now';
}

/** Today's date (YYYY-MM-DD) in India time, minus `days`. */
export function istDay(days = 0, now = Date.now()): string {
  const d = new Date(now - days * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    d,
  );
}

/** snake_case / camelCase codes as words: "pending_user" → "Pending user". */
export const humanize = (code: string | null | undefined) => {
  if (!code) return '—';
  const s = code
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_.-]+/g, ' ')
    .toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Whether an ISO time is still ahead (kept out of render bodies, which must stay pure). */
export const isFuture = (iso: string | null | undefined, now = Date.now()) => !!iso && Date.parse(iso) > now;

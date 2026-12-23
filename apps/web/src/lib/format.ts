import { intlLocale, type Locale } from './locale';

/** Formats a number for display; `null`/`undefined` become an en dash. */
export function num(locale: Locale, value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  return new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

/** Signed number (`+0.4`, `−0.5`) for rates of change. */
export function signed(locale: Locale, value: number, digits = 1): string {
  const text = num(locale, Math.abs(value), digits);
  if (Math.abs(value) < 10 ** -digits / 2) return text;
  return `${value > 0 ? '+' : '−'}${text}`;
}

const parseLocalDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d, 12));
};

/** A calendar date (`YYYY-MM-DD`) such as “23 Dec 2026”. Always formatted in UTC so no day shifts. */
export function date(locale: Locale, iso: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
    ...opts,
  }).format(parseLocalDate(iso));
}

export const shortDate = (locale: Locale, iso: string) => date(locale, iso, { year: undefined });

export const weekdayName = (locale: Locale, iso: string) =>
  date(locale, iso, { weekday: 'long', day: undefined, month: undefined, year: undefined });

/** A timestamp in the person's time zone (falls back to India time). */
export function dateTime(locale: Locale, iso: string, timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso));
}

/** Time of day in the person's time zone, like 7:30 pm. */
export function time(locale: Locale, iso: string, timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { hour: 'numeric', minute: '2-digit', timeZone }).format(
    new Date(iso),
  );
}

/** Today's calendar date in a time zone, as `YYYY-MM-DD`. */
export function todayIn(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(iso: string, days: number): string {
  const d = parseLocalDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const isLocalDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseLocalDate(value).getTime());

/** Time-of-day greeting key for an hour 0–23. */
export function greetingKey(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

export function hourIn(timeZone: string, now = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(now));
}

/**
 * Calories are shown only when the person hasn't hidden them (a profile setting for people who prefer
 * not to see numbers). When hidden, callers show portions and adherence words instead.
 */
export function kcalText(
  locale: Locale,
  value: number | null | undefined,
  display: { showCalorieNumbers: boolean } | null | undefined,
): string | null {
  if (!display?.showCalorieNumbers) return null;
  return `${num(locale, value)} kcal`;
}

/** Reading time in minutes for a markdown article (≈ 200 words a minute, at least 1). */
export function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** The calendar date of an instant in a time zone, e.g. a renewal at 18:30 UTC is the next day in India. */
export const instantDate = (locale: Locale, iso: string, timeZone = 'Asia/Kolkata'): string =>
  date(locale, todayIn(timeZone, new Date(iso)));

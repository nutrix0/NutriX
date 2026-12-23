/** Display helpers for progress: numbers, dates, badge icons and notification links. No React. */
import { ticketIdFromLink } from '@/features/support/links';
import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof Ionicons>['name'];

const loc = (lang: string) => (lang === 'hi' ? 'hi-IN' : 'en-IN');
const nf = (lang: string, digits: number) => new Intl.NumberFormat(loc(lang), { maximumFractionDigits: digits });

export const formatNum = (n: number, lang = 'en', digits = 0): string => nf(lang, digits).format(n);

/** 72.35 → "72.4". */
export const formatKg = (kg: number, lang = 'en'): string =>
  new Intl.NumberFormat(loc(lang), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kg);

/** Signed rate, "−0.4" / "+0.2" (a true minus sign so it reads well). */
export function signedKg(kg: number, lang = 'en'): string {
  const v = formatKg(Math.abs(kg), lang);
  if (Math.abs(kg) < 0.05) return v;
  return `${kg < 0 ? '−' : '+'}${v}`;
}

const utcDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
};

/** "12 Dec" (short) or "Sat, 12 Dec". */
export function dayLabel(date: string, lang = 'en', withWeekday = false): string {
  return utcDate(date).toLocaleDateString(loc(lang), {
    day: 'numeric',
    month: 'short',
    ...(withWeekday ? { weekday: 'short' } : {}),
    timeZone: 'UTC',
  });
}

/** "7–13 Dec" / "28 Nov – 4 Dec". */
export function rangeLabel(from: string, to: string, lang = 'en'): string {
  const a = utcDate(from);
  const b = utcDate(to);
  if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) {
    return `${a.getUTCDate().toLocaleString(loc(lang))}–${dayLabel(to, lang)}`;
  }
  return `${dayLabel(from, lang)} – ${dayLabel(to, lang)}`;
}

/** "December 2026". */
export const monthLabel = (date: string, lang = 'en'): string =>
  utcDate(date).toLocaleDateString(loc(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Seven narrow weekday names, Monday first. */
export function weekdayInitials(lang = 'en'): string[] {
  // 2026-12-07 is a Monday.
  return Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2026, 11, 7 + i)).toLocaleDateString(loc(lang), { weekday: 'narrow', timeZone: 'UTC' }),
  );
}

/** "7.5 h" style hours with one decimal. */
export const formatHours = (h: number, lang = 'en'): string => formatNum(h, lang, 1);

/** Server badge icon names → Ionicons. */
const BADGE_ICONS: Record<string, IconName> = {
  dumbbell: 'barbell',
  medal: 'medal',
  trophy: 'trophy',
  'trending-up': 'trending-up',
  weight: 'fitness',
  flame: 'flame',
  food: 'restaurant',
  'calendar-check': 'calendar',
  water: 'water',
  scale: 'speedometer',
  moon: 'moon',
  walk: 'walk',
};
export const badgeIcon = (icon: string): IconName => BADGE_ICONS[icon] ?? 'ribbon';

/**
 * Notification links (`nutrix://…`) → an app route, or null when there is nothing to open.
 * Unknown links are ignored rather than navigated to.
 */
export function routeForLink(link: string | null): string | null {
  if (!link) return null;
  // Support replies link to their ticket (the API sends `/support/tickets/<id>`).
  const ticket = ticketIdFromLink(link);
  if (ticket) return `/help/${ticket}`;
  const m = /^nutrix:\/\/(.+)$/.exec(link);
  if (!m) return null;
  const path = m[1]!;
  const weekly = /^progress\/weekly\/(\d{4}-\d{2}-\d{2})$/.exec(path);
  if (weekly) return `/progress/report/${weekly[1]}`;
  if (path === 'workouts/today') return '/workouts';
  if (path === 'diet/today') return '/diet';
  if (path === 'progress' || path.startsWith('progress/badges')) return '/progress/badges';
  return null;
}

import type { TFunction } from 'i18next';
import type { ExclusionReason, NewRecord, Suggestion, TodayItem, PlanItem } from './types';

type T = TFunction;

/** "3 sets · 8–12 reps · Rest 90 s" for a plan or today item. */
export function prescription(
  t: T,
  item: Pick<TodayItem | PlanItem, 'sets' | 'repRange' | 'durationSecRange' | 'restSec' | 'targetRpe'>,
): string {
  const parts = [t('workouts:common.sets', { count: item.sets })];
  if (item.repRange) parts.push(t('workouts:common.reps', { min: item.repRange[0], max: item.repRange[1] }));
  else if (item.durationSecRange)
    parts.push(t('workouts:common.seconds', { min: item.durationSecRange[0], max: item.durationSecRange[1] }));
  if (item.targetRpe) parts.push(t('workouts:common.rpe', { rpe: item.targetRpe }));
  parts.push(t('workouts:common.rest', { seconds: item.restSec }));
  return parts.join(' · ');
}

export function suggestionText(t: T, s: Suggestion | null): string | null {
  if (!s) return null;
  return t(`workouts:suggestion.${s.kind}`, {
    weight: s.weightKg ?? '',
    seconds: s.durationSec ?? '',
    name: s.progressionExercise?.name ?? '',
  });
}

/** Same text for a suggestion stored in an in-progress session. */
export function storedSuggestionText(
  t: T,
  s: { kind: string; weightKg: number | null; durationSec: number | null; progressionName: string | null } | null,
): string | null {
  if (!s) return null;
  return t(`workouts:suggestion.${s.kind}`, {
    weight: s.weightKg ?? '',
    seconds: s.durationSec ?? '',
    name: s.progressionName ?? '',
  });
}

export function recordValue(t: T, r: Pick<NewRecord, 'value' | 'unit'>): string {
  const v = Number.isInteger(r.value) ? String(r.value) : r.value.toFixed(1);
  return `${v} ${t(`workouts:recordUnits.${r.unit}`)}`;
}

export function reasonText(t: T, r: ExclusionReason): string {
  return t(`workouts:reasons.${r.kind}`, { items: (r.missing ?? []).join(', ') });
}

export function musclesText(t: T, muscles: readonly string[]): string {
  return muscles.map((m) => t(`workouts:muscles.${m}`)).join(', ');
}

/** Short weekday name for a `YYYY-MM-DD` date (0 = Sunday, as in the API). */
export function weekdayName(t: T, date: string, long = false): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const names = t(long ? 'common:weekdaysLong' : 'common:weekdays', { returnObjects: true }) as string[];
  return names[wd] ?? date;
}

export function timeOfDay(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale === 'hi' ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function dateLabel(date: string, locale: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: 'UTC',
  });
}

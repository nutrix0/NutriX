import type { TFunction } from 'i18next';
import { addDays } from '@/lib/dates';
import { formatQuantity } from './format';
import type { MealSlot } from './types';

type T = TFunction;

export const slotName = (t: T, slot: MealSlot): string => t(`nutrition:slots.${slot}`);

/** "Today", "Yesterday", or "Mon, 21 Dec". */
export function dateLabel(t: T, date: string, today: string, locale: string): string {
  if (date === today) return t('nutrition:date.today');
  if (date === addDays(today, -1)) return t('nutrition:date.yesterday');
  if (date === addDays(today, 1)) return t('nutrition:date.tomorrow');
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "1 katori (150 g)" or "1.5 × 1 katori (150 g)". */
export function portionText(quantity: number, servingLabel: string | null, locale: string): string {
  if (!servingLabel) return quantity === 1 ? '' : `× ${formatQuantity(quantity, locale)}`;
  return quantity === 1 ? servingLabel : `${formatQuantity(quantity, locale)} × ${servingLabel}`;
}

/** Meal slot that fits the current time (used as the default when logging). */
export function slotForHour(hour: number, slots: readonly MealSlot[]): MealSlot {
  const order: [number, MealSlot][] = [
    [10, 'breakfast'],
    [12, 'mid_morning'],
    [15, 'lunch'],
    [19, 'evening_snack'],
    [22, 'dinner'],
    [24, 'bedtime'],
  ];
  const wanted = order.find(([h]) => hour < h)?.[1] ?? 'dinner';
  if (!slots.length || slots.includes(wanted)) return wanted;
  const idx = order.findIndex(([, s]) => s === wanted);
  // Nearest slot the user has, looking back first (a late breakfast is still breakfast).
  for (let d = 1; d < order.length; d++) {
    const back = order[idx - d]?.[1];
    if (back && slots.includes(back)) return back;
    const fwd = order[idx + d]?.[1];
    if (fwd && slots.includes(fwd)) return fwd;
  }
  return slots[0] ?? 'breakfast';
}

/** "USDA data", "Estimated", "Calculated from ingredients". */
export function qualityText(t: T, source: string, grade: string | null): string {
  const keys: Record<string, string> = {
    USDA_SR: 'usda',
    IFCT2017: 'ifct',
    label: 'label',
    estimated: 'estimated',
    computed: 'computed',
  };
  const key = keys[source] ?? 'other';
  return grade
    ? t('nutrition:quality.withGrade', { source: t(`nutrition:quality.${key}`), grade })
    : t(`nutrition:quality.${key}`);
}

/** Grams for a shopping list: "750 g", "1.2 kg". */
export function shoppingAmount(grams: number, locale: string): string {
  if (grams >= 1000) return `${formatQuantity(Math.round(grams / 100) / 10, locale)} kg`;
  return `${Math.round(grams)} g`;
}

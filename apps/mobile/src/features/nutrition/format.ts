/**
 * Display helpers. Calories may be hidden for a user (health screening): the server then sends
 * `kcal: null`, and nothing here prints a number for it.
 */
import type { Nutrients } from './types';
import { NUTRIENT_KEYS } from './types';

export const ZERO_NUTRIENTS: Nutrients = {
  kcal: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
  fibreG: 0,
  sugarG: 0,
  sodiumMg: 0,
};

const nf = (locale: string, digits = 0) =>
  new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: digits });

/** 1240 → "1,240". */
export const formatNumber = (n: number, locale = 'en', digits = 0): string => nf(locale, digits).format(n);

/** Grams with one decimal under 10 g ("4.5"), whole above ("24"). */
export const formatGrams = (g: number, locale = 'en'): string => formatNumber(g, locale, Math.abs(g) < 10 ? 1 : 0);

/**
 * "≈ 1,240 ± 12%" (no unit). `null` kcal (hidden) returns null so callers show portions instead.
 * The ± is dropped when there is nothing logged.
 */
export function approxKcal(kcal: number | null, uncertaintyPct: number, locale = 'en'): string | null {
  if (kcal === null) return null;
  const value = formatNumber(Math.round(kcal), locale);
  if (kcal <= 0 || uncertaintyPct <= 0) return value;
  return `≈ ${value} ± ${Math.round(uncertaintyPct)}%`;
}

/** Fraction 0–1 for progress bars (targets ≤ 0 count as met). */
export const fraction = (consumed: number, target: number): number =>
  target > 0 ? Math.max(0, Math.min(1, consumed / target)) : 1;

/** "1", "1.5", "0.25" without trailing zeros. */
export const formatQuantity = (q: number, locale = 'en'): string => formatNumber(q, locale, 2);

/** Multiplies nutrients (kcal stays null when hidden). */
export function scaleNutrients(n: Nutrients, factor: number): Nutrients {
  const out = { ...n };
  for (const k of NUTRIENT_KEYS) {
    const v = n[k];
    out[k] = (v === null ? null : v * factor) as never;
  }
  return out;
}

/** Sum; kcal is null if any part hides it. */
export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  const out = { ...a };
  for (const k of NUTRIENT_KEYS) {
    const x = a[k];
    const y = b[k];
    out[k] = (x === null || y === null ? null : x + y) as never;
  }
  return out;
}

export function subtractNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return addNutrients(a, scaleNutrients(b, -1));
}

/** Rounds for display/storage: kcal and sodium whole, grams one decimal. */
export function roundNutrients(n: Nutrients): Nutrients {
  const out = { ...n };
  for (const k of NUTRIENT_KEYS) {
    const v = n[k];
    if (v === null) continue;
    out[k] = (k === 'kcal' || k === 'sodiumMg' ? Math.round(v) : Math.round(v * 10) / 10) as never;
  }
  return out;
}

/** Hides kcal when the user's display rules say so (for client-side previews). */
export const withDisplay = (n: Nutrients, showCalories: boolean): Nutrients =>
  showCalories ? n : { ...n, kcal: null };

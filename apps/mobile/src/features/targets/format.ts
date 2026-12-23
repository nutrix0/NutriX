/** Formatting for targets: whole numbers, Indian digit grouping, signed changes. */

const nf = (locale: string, digits = 0) =>
  new Intl.NumberFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });

export const formatInt = (n: number, locale = 'en'): string => nf(locale).format(Math.round(n));

/** 2500 ml → "2.5". Rounded to 0.1 L. */
export const mlToLitres = (ml: number, locale = 'en'): string => nf(locale, 1).format(Math.round(ml / 100) / 10);

export const formatKg = (kg: number, locale = 'en'): string => nf(locale, 1).format(Math.round(kg * 10) / 10);

/** Signed change with a real minus sign; zero has no sign. */
export function signed(n: number, digits = 0, locale = 'en'): string {
  const factor = 10 ** digits;
  const r = Math.round(n * factor) / factor;
  if (r === 0) return nf(locale, digits).format(0);
  return `${r > 0 ? '+' : '−'}${nf(locale, digits).format(Math.abs(r))}`;
}

/** Direction of the daily calorie adjustment, for wording ("deficit", "surplus", "maintenance"). */
export function adjustmentKind(adjustment: number): 'deficit' | 'surplus' | 'maintenance' {
  if (adjustment <= -50) return 'deficit';
  if (adjustment >= 50) return 'surplus';
  return 'maintenance';
}

/** Weeks → rough months for long goal estimates ("about 6 months"). */
export function goalDuration(weeks: number): { unit: 'weeks' | 'months'; count: number } {
  if (weeks <= 12) return { unit: 'weeks', count: Math.max(1, Math.round(weeks)) };
  return { unit: 'months', count: Math.round(weeks / 4.345) };
}

/** Keeps only the fields that differ from the base, dropping empty sections. */
export function changedSections<T extends Record<string, Record<string, unknown> | undefined>>(
  next: T,
  base: T,
): Partial<T> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [section, fields] of Object.entries(next)) {
    if (!fields) continue;
    const baseFields = base[section] ?? {};
    const diff = Object.fromEntries(Object.entries(fields).filter(([k, v]) => v !== undefined && v !== baseFields[k]));
    if (Object.keys(diff).length > 0) out[section] = diff;
  }
  return out as Partial<T>;
}

import type { Benefit, Plan, PlansResponse } from './types';

/** "₹29" / "₹249" (no paise when whole), or "₹20.75". */
export function formatPaise(amountPaise: number, lang: string, currency = 'INR'): string {
  const whole = amountPaise % 100 === 0;
  return new Intl.NumberFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amountPaise / 100);
}

export function formatDay(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Monthly first, then yearly. */
export const sortPlans = (res: PlansResponse): Plan[] =>
  [...res.plans].sort((a, b) => (a.period === b.period ? 0 : a.period === 'monthly' ? -1 : 1));

/** Text in the app language from the server's `{ en, hi }` pairs. */
export const localized = (text: { en: string; hi: string }, lang: string): string =>
  lang === 'hi' ? text.hi : text.en;

/** Benefits that work today, and the ones that come with features not switched on yet (AI). */
export function splitBenefits(benefits: readonly Benefit[]): { now: Benefit[]; later: Benefit[] } {
  return { now: benefits.filter((b) => b.available), later: benefits.filter((b) => !b.available) };
}

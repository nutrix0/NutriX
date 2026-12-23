import { labels } from '@/i18n';
import { num } from '@/lib/format';
import type { Locale } from '@/lib/locale';
import type { FoodDetail } from '@/lib/public-api';

/** One-sentence nutrition summary for the default serving (page lead and meta description). */
export function foodSummary(locale: Locale, food: FoodDetail): string {
  const n = food.perServing;
  const m = labels(locale).macros;
  return `${food.serving.label}: ${num(locale, n.kcal)} kcal, ${m.protein} ${num(locale, n.proteinG, 1)} g, ${m.carbs} ${num(locale, n.carbsG, 1)} g, ${m.fat} ${num(locale, n.fatG, 1)} g, ${m.fibre} ${num(locale, n.fibreG, 1)} g.`;
}

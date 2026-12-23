/** Serving and quantity maths for logging (client-side previews; the server recomputes on sync). */
import { roundNutrients, scaleNutrients } from './format';
import type { DetailServing, FoodDetail, FoodSearchItem, Nutrients } from './types';

export const QUANTITY_STEP = 0.25;
export const MIN_QUANTITY = 0.25;
/** Server limit per entry. */
export const MAX_QUANTITY = 20;

export interface ServingOption {
  key: string;
  label: string;
  grams: number;
  default: boolean;
  /** Nutrients of one serving. */
  nutrients: Nutrients;
}

/** Servings to choose from: every serving from the detail, else just the search result's default. */
export function servingOptions(
  item: Pick<FoodSearchItem, 'serving' | 'perServing'>,
  detail?: FoodDetail | null,
): ServingOption[] {
  if (detail?.servings.length) {
    return detail.servings.map((s: DetailServing) => ({
      key: s.key,
      label: s.label,
      grams: s.grams,
      default: s.default,
      nutrients: s.nutrients,
    }));
  }
  return [
    {
      key: item.serving.key,
      label: item.serving.label,
      grams: item.serving.grams,
      default: true,
      nutrients: item.perServing,
    },
  ];
}

export function defaultServing(options: readonly ServingOption[]): ServingOption | undefined {
  return options.find((o) => o.default) ?? options[0];
}

/** Clamps to [0.25, 20] in quarter steps. */
export function clampQuantity(q: number): number {
  if (!Number.isFinite(q)) return 1;
  const stepped = Math.round(q / QUANTITY_STEP) * QUANTITY_STEP;
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Number(stepped.toFixed(2))));
}

export function previewNutrients(serving: ServingOption, quantity: number): Nutrients {
  return roundNutrients(scaleNutrients(serving.nutrients, quantity));
}

export const gramsFor = (serving: ServingOption, quantity: number): number =>
  Math.round(serving.grams * quantity * 10) / 10;

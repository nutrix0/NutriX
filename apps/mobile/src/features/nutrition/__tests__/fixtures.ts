import type { FoodLogEntry, FoodSyncEntry, Nutrients, NutritionDay } from '../types';

export const N = (kcal: number | null, proteinG = 0, carbsG = 0, fatG = 0): Nutrients => ({
  kcal,
  proteinG,
  carbsG,
  fatG,
  fibreG: 0,
  sugarG: 0,
  sodiumMg: 0,
});

export const progress = (target: number) => ({ consumed: 0, target, remaining: target, pct: 0 });

export function day(over: Partial<NutritionDay> = {}): NutritionDay {
  return {
    localDate: '2026-12-23',
    display: { showCalorieNumbers: true, showWaterTarget: true },
    totals: N(0),
    uncertaintyPct: 0,
    kcalRange: { min: 0, max: 0 },
    progress: {
      kcal: progress(2000),
      proteinG: progress(100),
      carbsG: progress(250),
      fatG: progress(60),
      fibreG: progress(30),
    },
    meals: [],
    water: { ml: 0, targetMl: 2500, entries: [] },
    planned: null,
    ...over,
  };
}

export function serverEntry(clientId: string, over: Partial<FoodLogEntry> = {}): FoodLogEntry {
  return {
    id: `srv-${clientId}`,
    clientId,
    localDate: '2026-12-23',
    slot: 'lunch',
    kind: 'recipe',
    itemId: 'item-1',
    slug: 'dal-tadka',
    name: 'Dal tadka',
    servingKey: 'katori',
    servingLabel: '1 katori (150 g)',
    quantity: 1,
    grams: 150,
    nutrients: N(200, 10, 25, 6),
    uncertaintyPct: 10,
    source: 'search',
    planId: null,
    loggedAt: '2026-12-23T07:30:00.000Z',
    deleted: false,
    updatedAt: '2026-12-23T07:31:00.000Z',
    ...over,
  };
}

export function foodPayload(clientId: string, over: Partial<FoodSyncEntry> = {}): FoodSyncEntry {
  return {
    clientId,
    localDate: '2026-12-23',
    slot: 'lunch',
    kind: 'recipe',
    itemId: 'item-1',
    servingKey: 'katori',
    quantity: 1,
    source: 'search',
    loggedAt: '2026-12-23T08:00:00.000Z',
    clientUpdatedAt: '2026-12-23T08:00:00.000Z',
    ...over,
  };
}

export const preview = (name: string, kcal: number | null = 100, proteinG = 5) => ({
  name,
  servingLabel: '1 bowl',
  nutrients: N(kcal, proteinG, 10, 2),
  uncertaintyPct: 20,
});

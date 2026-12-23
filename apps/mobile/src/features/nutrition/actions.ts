/**
 * Logging actions. Everything goes through the offline outbox (so it works without a connection) and shows in the
 * day view immediately; the server recomputes nutrients for library items on sync.
 */
import { localDate } from '@/lib/dates';
import { ulid } from '@/lib/ulid';
import { ZERO_NUTRIENTS, roundNutrients, scaleNutrients, withDisplay } from './format';
import { foodTombstone, waterTombstone, type DayEntry, type DayWater } from './merge';
import type { FoodPreview } from './outbox';
import { gramsFor, previewNutrients, type ServingOption } from './portions';
import type { QuickAddValues } from './quickAdd';
import { nutritionOutbox } from './sync';
import type { FoodSyncEntry, MealSlot, PlannedMeal } from './types';

/** Uncertainty the server gives quick adds. */
const QUICK_ADD_UNCERTAINTY_PCT = 25;

/**
 * When the entry was eaten: now for today; noon of that day for an earlier date (the server keeps the device's date
 * only if it is within a day of `loggedAt`).
 */
export function loggedAtFor(date: string, now: Date = new Date()): string {
  if (date === localDate(now)) return now.toISOString();
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

function base(
  date: string,
  slot: MealSlot,
): Pick<FoodSyncEntry, 'clientId' | 'localDate' | 'slot' | 'loggedAt' | 'clientUpdatedAt'> {
  return {
    clientId: ulid(),
    localDate: date,
    slot,
    loggedAt: loggedAtFor(date),
    clientUpdatedAt: new Date().toISOString(),
  };
}

export async function logLibraryItem(
  userId: string,
  o: {
    date: string;
    slot: MealSlot;
    item: { id: string; kind: 'food' | 'recipe'; name: string; uncertaintyPct: number };
    serving: ServingOption;
    quantity: number;
    source: 'search' | 'recent';
    showCalories: boolean;
  },
) {
  const payload: FoodSyncEntry = {
    ...base(o.date, o.slot),
    kind: o.item.kind,
    itemId: o.item.id,
    servingKey: o.serving.key,
    quantity: o.quantity,
    source: o.source,
  };
  const preview: FoodPreview = {
    name: o.item.name,
    servingLabel: o.serving.label,
    nutrients: withDisplay(previewNutrients(o.serving, o.quantity), o.showCalories),
    uncertaintyPct: o.item.uncertaintyPct,
  };
  await nutritionOutbox.enqueueFood(userId, payload, preview);
  void nutritionOutbox.flush(userId);
  return { clientId: payload.clientId, grams: gramsFor(o.serving, o.quantity) };
}

export async function logQuickAdd(
  userId: string,
  o: { date: string; slot: MealSlot; values: QuickAddValues; quantity?: number; showCalories: boolean },
) {
  const quantity = o.quantity ?? 1;
  const perOne = {
    ...ZERO_NUTRIENTS,
    kcal: o.values.kcal,
    proteinG: o.values.proteinG,
    carbsG: o.values.carbsG,
    fatG: o.values.fatG,
  };
  const payload: FoodSyncEntry = {
    ...base(o.date, o.slot),
    kind: 'custom',
    customName: o.values.name,
    quantity,
    nutrients: perOne,
    source: 'quick_add',
  };
  const preview: FoodPreview = {
    name: o.values.name,
    servingLabel: null,
    nutrients: withDisplay(roundNutrients(scaleNutrients(perOne, quantity)), o.showCalories),
    uncertaintyPct: QUICK_ADD_UNCERTAINTY_PCT,
  };
  await nutritionOutbox.enqueueFood(userId, payload, preview);
  void nutritionOutbox.flush(userId);
  return payload.clientId;
}

/** "Ate as planned": one entry per planned item, linked to the plan (works offline). */
export async function logPlannedMeal(userId: string, o: { date: string; planId: string; meal: PlannedMeal }) {
  for (const it of o.meal.items) {
    const payload: FoodSyncEntry = {
      ...base(o.date, o.meal.slot),
      kind: it.kind,
      itemId: it.itemId,
      servingKey: it.servingKey,
      quantity: it.quantity,
      source: 'plan',
      planId: o.planId,
    };
    await nutritionOutbox.enqueueFood(userId, payload, {
      name: it.name,
      servingLabel: it.servingLabel,
      nutrients: it.nutrients,
      // The plan view carries no uncertainty: show the plain preview (no ± range) until the
      // server's computed entry, with its real uncertainty, replaces it after sync.
      uncertaintyPct: 0,
    });
  }
  void nutritionOutbox.flush(userId);
}

export async function addWater(userId: string, date: string, ml: number) {
  const clientId = ulid();
  await nutritionOutbox.enqueueWater(userId, {
    clientId,
    localDate: date,
    ml,
    loggedAt: loggedAtFor(date),
    clientUpdatedAt: new Date().toISOString(),
  });
  void nutritionOutbox.flush(userId);
  return clientId;
}

export async function deleteEntry(userId: string, entry: DayEntry) {
  await nutritionOutbox.remove(userId, entry.clientId, entry.id ? foodTombstone(entry) : undefined);
  void nutritionOutbox.flush(userId);
}

export async function deleteWater(userId: string, water: DayWater) {
  await nutritionOutbox.remove(userId, water.clientId, water.id ? waterTombstone(water) : undefined);
  void nutritionOutbox.flush(userId);
}

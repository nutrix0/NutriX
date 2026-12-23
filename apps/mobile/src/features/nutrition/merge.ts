/**
 * Today's view = the server's day + whatever is still queued on this phone.
 *
 * - Queued adds show at once (marked "not synced yet") with preview numbers; queued deletes hide the server's copy.
 * - Rows are keyed by `clientId`, so when the server's copy arrives it replaces the queued one without a flicker.
 * - Totals and progress are recomputed from the visible rows.
 */
import { ZERO_NUTRIENTS, addNutrients, roundNutrients } from './format';
import type { FoodPreview, QueuedEntry, QueuedFood, QueuedWater } from './outbox';
import type {
  FoodLogEntry,
  FoodSyncEntry,
  MealPlan,
  MealSlot,
  Nutrients,
  NutritionDay,
  PlannedMeal,
  WaterSyncEntry,
} from './types';
import { MEAL_SLOTS } from './types';

export interface DayEntry {
  clientId: string;
  /** Server id once synced. */
  id: string | null;
  slot: MealSlot;
  kind: FoodLogEntry['kind'];
  itemId: string | null;
  slug: string | null;
  name: string | null;
  servingKey: string | null;
  servingLabel: string | null;
  quantity: number;
  nutrients: Nutrients;
  uncertaintyPct: number;
  source: FoodLogEntry['source'];
  planId: string | null;
  loggedAt: string;
  localDate: string;
  pending: boolean;
  failed: boolean;
  errors: { path: string; message: string }[];
}

export interface DayWater {
  clientId: string;
  id: string | null;
  ml: number;
  loggedAt: string;
  localDate: string;
  pending: boolean;
  failed: boolean;
}

export interface Progress {
  consumed: number;
  target: number;
  remaining: number;
  pct: number;
}

export interface MergedMeal {
  slot: MealSlot;
  entries: DayEntry[];
  totals: Nutrients;
  planned: (PlannedMeal & { logged: boolean }) | null;
}

export interface MergedDay {
  localDate: string;
  display: NutritionDay['display'];
  totals: Nutrients;
  uncertaintyPct: number;
  progress: { kcal: Progress | null; proteinG: Progress; carbsG: Progress; fatG: Progress; fibreG: Progress };
  meals: MergedMeal[];
  water: { ml: number; targetMl: number | null; entries: DayWater[] };
  planId: string | null;
  pendingCount: number;
}

const fromServer = (e: FoodLogEntry): DayEntry => ({
  clientId: e.clientId,
  id: e.id,
  slot: e.slot,
  kind: e.kind,
  itemId: e.itemId,
  slug: e.slug,
  name: e.name,
  servingKey: e.servingKey,
  servingLabel: e.servingLabel,
  quantity: e.quantity,
  nutrients: e.nutrients,
  uncertaintyPct: e.uncertaintyPct,
  source: e.source,
  planId: e.planId,
  loggedAt: e.loggedAt,
  localDate: e.localDate,
  pending: false,
  failed: false,
  errors: [],
});

const fromQueue = (q: QueuedFood): DayEntry => ({
  clientId: q.clientId,
  id: null,
  slot: q.payload.slot,
  kind: q.payload.kind,
  itemId: q.payload.itemId ?? null,
  slug: null,
  name: q.preview.name ?? q.payload.customName ?? null,
  servingKey: q.payload.servingKey ?? null,
  servingLabel: q.preview.servingLabel,
  quantity: q.payload.quantity,
  nutrients: q.preview.nutrients,
  uncertaintyPct: q.preview.uncertaintyPct,
  source: q.payload.source,
  planId: q.payload.planId ?? null,
  loggedAt: q.payload.loggedAt ?? q.queuedAt,
  localDate: q.payload.localDate ?? '',
  pending: true,
  failed: q.status === 'failed',
  errors: q.errors,
});

/** Energy uncertainty of a sum, like the server: √Σ(kcalᵢ·uᵢ)² / Σkcalᵢ. */
export function combinedUncertainty(entries: readonly { nutrients: Nutrients; uncertaintyPct: number }[]): number {
  let total = 0;
  let variance = 0;
  for (const e of entries) {
    const k = e.nutrients.kcal ?? 0;
    total += k;
    variance += (k * e.uncertaintyPct) ** 2;
  }
  return total > 0 ? Math.round(Math.sqrt(variance) / total) : 0;
}

const progressOf = (consumed: number, target: number): Progress => ({
  consumed: Math.round(consumed * 10) / 10,
  target,
  remaining: Math.round((target - consumed) * 10) / 10,
  pct: target > 0 ? Math.round((consumed / target) * 100) : 0,
});

export function mergeDay(day: NutritionDay, queued: readonly QueuedEntry[]): MergedDay {
  const date = day.localDate;
  const mine = queued.filter((q) => (q.payload.localDate ?? '') === date);
  const queuedFood = new Map(mine.filter((q): q is QueuedFood => q.type === 'food').map((q) => [q.clientId, q]));
  const queuedWater = new Map(mine.filter((q): q is QueuedWater => q.type === 'water').map((q) => [q.clientId, q]));

  // Food rows: server rows (unless deleted or edited locally) + queued rows.
  const rows: DayEntry[] = [];
  const seen = new Set<string>();
  for (const meal of day.meals) {
    for (const e of meal.entries) {
      seen.add(e.clientId);
      const q = queuedFood.get(e.clientId);
      if (q?.payload.deleted) continue;
      rows.push(q ? { ...fromQueue(q), id: e.id, slug: e.slug } : fromServer(e));
    }
  }
  for (const q of queuedFood.values()) {
    if (seen.has(q.clientId) || q.payload.deleted) continue;
    rows.push(fromQueue(q));
  }
  rows.sort((a, b) => a.loggedAt.localeCompare(b.loggedAt) || a.clientId.localeCompare(b.clientId));

  const hidden = !day.display.showCalorieNumbers;
  const totals = roundNutrients(
    rows.reduce((acc, r) => addNutrients(acc, r.nutrients), { ...ZERO_NUTRIENTS, kcal: hidden ? null : 0 }),
  );
  const uncertaintyPct = hidden ? day.uncertaintyPct : combinedUncertainty(rows);

  const planId = day.planned?.planId ?? null;
  const slots = new Set<MealSlot>([...(day.planned?.meals.map((m) => m.slot) ?? []), ...rows.map((r) => r.slot)]);
  const meals: MergedMeal[] = MEAL_SLOTS.filter((s) => slots.has(s)).map((slot) => {
    const entries = rows.filter((r) => r.slot === slot);
    const planned = day.planned?.meals.find((m) => m.slot === slot) ?? null;
    return {
      slot,
      entries,
      totals: roundNutrients(
        entries.reduce((acc, r) => addNutrients(acc, r.nutrients), { ...ZERO_NUTRIENTS, kcal: hidden ? null : 0 }),
      ),
      planned: planned ? { ...planned, logged: entries.some((e) => e.source === 'plan' && e.planId === planId) } : null,
    };
  });

  // Water.
  const water: DayWater[] = [];
  const seenWater = new Set<string>();
  for (const w of day.water.entries) {
    seenWater.add(w.clientId);
    const q = queuedWater.get(w.clientId);
    if (q?.payload.deleted) continue;
    water.push({
      clientId: w.clientId,
      id: w.id,
      ml: q?.payload.ml ?? w.ml,
      loggedAt: w.loggedAt,
      localDate: date,
      pending: !!q,
      failed: q?.status === 'failed',
    });
  }
  for (const q of queuedWater.values()) {
    if (seenWater.has(q.clientId) || q.payload.deleted) continue;
    water.push({
      clientId: q.clientId,
      id: null,
      ml: q.payload.ml,
      loggedAt: q.payload.loggedAt ?? q.queuedAt,
      localDate: date,
      pending: true,
      failed: q.status === 'failed',
    });
  }
  water.sort((a, b) => a.loggedAt.localeCompare(b.loggedAt) || a.clientId.localeCompare(b.clientId));

  const p = day.progress;
  return {
    localDate: date,
    display: day.display,
    totals,
    uncertaintyPct,
    progress: {
      kcal: p.kcal && totals.kcal !== null ? progressOf(totals.kcal, p.kcal.target) : null,
      proteinG: progressOf(totals.proteinG, p.proteinG.target),
      carbsG: progressOf(totals.carbsG, p.carbsG.target),
      fatG: progressOf(totals.fatG, p.fatG.target),
      fibreG: progressOf(totals.fibreG, p.fibreG.target),
    },
    meals,
    water: { ml: water.reduce((s, w) => s + w.ml, 0), targetMl: day.water.targetMl, entries: water },
    planId,
    pendingCount: mine.length,
  };
}

/**
 * A day view built from the cached weekly plan, for when the phone is offline and has never loaded this day:
 * planned meals and targets, nothing logged yet (queued entries are merged on top).
 */
export function dayFromPlan(plan: MealPlan, date: string): NutritionDay | null {
  const pd = plan.days.find((d) => d.localDate === date);
  if (!pd) return null;
  const target = (n: number | null) => ({ consumed: 0, target: n ?? 0, remaining: n ?? 0, pct: 0 });
  const zero = { ...ZERO_NUTRIENTS, kcal: plan.display.showCalorieNumbers ? 0 : null };
  return {
    localDate: date,
    display: plan.display,
    totals: zero,
    uncertaintyPct: 0,
    kcalRange: null,
    progress: {
      kcal: plan.targets.kcal === null ? null : target(plan.targets.kcal),
      proteinG: target(plan.targets.proteinG),
      carbsG: target(plan.targets.carbsG),
      fatG: target(plan.targets.fatG),
      fibreG: target(plan.targets.fibreG),
    },
    meals: [],
    water: { ml: 0, targetMl: plan.targets.waterMl, entries: [] },
    planned: {
      planId: plan.id,
      meals: pd.meals.map((m) => ({
        slot: m.slot,
        name: m.name,
        logged: false,
        totals: m.totals,
        items: m.items.map((it) => ({
          index: it.index,
          itemId: it.itemId,
          kind: it.kind,
          name: it.name,
          servingKey: it.servingKey,
          servingLabel: it.servingLabel,
          quantity: it.quantity,
          grams: it.grams,
          nutrients: it.nutrients,
        })),
      })),
    },
  };
}

/** Sync payload that deletes a server entry (fields from the server's copy). */
export function foodTombstone(e: DayEntry): { type: 'food'; payload: FoodSyncEntry; preview: FoodPreview } {
  const payload: FoodSyncEntry = {
    clientId: e.clientId,
    localDate: e.localDate,
    slot: e.slot,
    kind: e.kind,
    quantity: e.quantity,
    source: e.source,
    loggedAt: e.loggedAt,
    clientUpdatedAt: e.loggedAt,
    deleted: true,
    ...(e.itemId ? { itemId: e.itemId } : {}),
    ...(e.servingKey ? { servingKey: e.servingKey } : {}),
    ...(e.planId ? { planId: e.planId } : {}),
    ...(e.kind === 'custom' && e.name ? { customName: e.name } : {}),
  };
  return {
    type: 'food',
    payload,
    preview: { name: e.name, servingLabel: e.servingLabel, nutrients: e.nutrients, uncertaintyPct: e.uncertaintyPct },
  };
}

export function waterTombstone(w: DayWater): { type: 'water'; payload: WaterSyncEntry } {
  return {
    type: 'water',
    payload: {
      clientId: w.clientId,
      localDate: w.localDate,
      ml: w.ml,
      loggedAt: w.loggedAt,
      clientUpdatedAt: w.loggedAt,
      deleted: true,
    },
  };
}

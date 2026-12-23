/// <reference types="jest" />
import { combinedUncertainty, dayFromPlan, foodTombstone, mergeDay } from '../merge';
import type { QueuedFood, QueuedWater } from '../outbox';
import type { MealPlan } from '../types';
import { N, day, foodPayload, preview, serverEntry } from './fixtures';

const queuedFood = (clientId: string, over: Partial<QueuedFood> = {}): QueuedFood => ({
  type: 'food',
  userId: 'u1',
  clientId,
  status: 'pending',
  errors: [],
  queuedAt: '2026-12-23T08:00:00.000Z',
  serverKnown: false,
  payload: foodPayload(clientId),
  preview: preview('Poha', 250, 6),
  ...over,
});

const queuedWater = (clientId: string, ml: number, deleted = false): QueuedWater => ({
  type: 'water',
  userId: 'u1',
  clientId,
  status: 'pending',
  errors: [],
  queuedAt: '2026-12-23T08:00:00.000Z',
  serverKnown: deleted,
  payload: {
    clientId,
    localDate: '2026-12-23',
    ml,
    loggedAt: '2026-12-23T09:00:00.000Z',
    clientUpdatedAt: 'x',
    ...(deleted ? { deleted: true } : {}),
  },
});

describe('mergeDay', () => {
  const server = day({
    meals: [{ slot: 'lunch', name: 'Lunch', entries: [serverEntry('s1')], totals: N(200, 10, 25, 6) }],
    water: {
      ml: 500,
      targetMl: 2500,
      entries: [{ id: 'w-srv', clientId: 'w1', ml: 500, loggedAt: '2026-12-23T07:00:00.000Z' }],
    },
  });

  it('shows the server day unchanged when nothing is queued', () => {
    const m = mergeDay(server, []);
    expect(m.meals.map((x) => x.slot)).toEqual(['lunch']);
    expect(m.meals[0]?.entries[0]).toMatchObject({ clientId: 's1', id: 'srv-s1', pending: false });
    expect(m.totals.kcal).toBe(200);
    expect(m.progress.kcal).toEqual({ consumed: 200, target: 2000, remaining: 1800, pct: 10 });
    expect(m.water.ml).toBe(500);
    expect(m.pendingCount).toBe(0);
  });

  it('adds queued entries as "not synced yet" rows and recomputes totals', () => {
    const m = mergeDay(server, [queuedFood('q1', { payload: foodPayload('q1', { slot: 'breakfast' }) })]);
    expect(m.meals.map((x) => x.slot)).toEqual(['breakfast', 'lunch']);
    const row = m.meals[0]!.entries[0]!;
    expect(row).toMatchObject({ clientId: 'q1', id: null, name: 'Poha', pending: true });
    expect(m.totals.kcal).toBe(450);
    expect(m.totals.proteinG).toBe(16);
    expect(m.progress.proteinG.remaining).toBe(84);
    expect(m.pendingCount).toBe(1);
  });

  it('hides a server entry that has a queued tombstone', () => {
    const tomb = queuedFood('s1', { serverKnown: true, payload: foodPayload('s1', { deleted: true }) });
    const m = mergeDay(server, [tomb]);
    expect(m.meals).toEqual([]);
    expect(m.totals.kcal).toBe(0);
  });

  it('replaces a server row with the queued edit but keeps its server id', () => {
    const edit = queuedFood('s1', {
      serverKnown: true,
      payload: foodPayload('s1', { quantity: 2 }),
      preview: preview('Dal', 400, 20),
    });
    const row = mergeDay(server, [edit]).meals[0]!.entries[0]!;
    expect(row).toMatchObject({ id: 'srv-s1', slug: 'dal-tadka', quantity: 2, pending: true });
    expect(row.nutrients.kcal).toBe(400);
  });

  it('shows failed entries with their errors', () => {
    const bad = queuedFood('q1', { status: 'failed', errors: [{ path: 'itemId', message: 'Unknown food' }] });
    const row = mergeDay(server, [bad])
      .meals.find((m) => m.slot === 'lunch')!
      .entries.find((e) => e.clientId === 'q1')!;
    expect(row.failed).toBe(true);
    expect(row.errors[0]?.message).toBe('Unknown food');
  });

  it('ignores queued entries for other dates', () => {
    const other = queuedFood('q1', { payload: foodPayload('q1', { localDate: '2026-12-22' }) });
    expect(mergeDay(server, [other]).pendingCount).toBe(0);
  });

  it('merges water adds and undo', () => {
    const m = mergeDay(server, [queuedWater('w2', 250), queuedWater('w1', 500, true)]);
    expect(m.water.ml).toBe(250);
    expect(m.water.entries.map((w) => [w.clientId, w.pending])).toEqual([['w2', true]]);
  });

  it('keeps kcal null everywhere when calories are hidden', () => {
    const hidden = day({
      display: { showCalorieNumbers: false, showWaterTarget: false },
      totals: N(null, 10),
      uncertaintyPct: 9,
      progress: { ...day().progress, kcal: null },
      meals: [
        { slot: 'lunch', name: 'Lunch', entries: [serverEntry('s1', { nutrients: N(null, 10) })], totals: N(null, 10) },
      ],
      water: { ml: 0, targetMl: null, entries: [] },
    });
    const m = mergeDay(hidden, [queuedFood('q1', { preview: preview('Poha', null, 6) })]);
    expect(m.totals.kcal).toBeNull();
    expect(m.meals[0]!.totals.kcal).toBeNull();
    expect(m.progress.kcal).toBeNull();
    expect(m.uncertaintyPct).toBe(9);
    expect(m.totals.proteinG).toBe(16);
    expect(m.water.targetMl).toBeNull();
  });

  it('marks a planned meal logged once a plan entry for it exists (queued or synced)', () => {
    const planned = day({
      planned: {
        planId: 'p1',
        meals: [{ slot: 'dinner', name: 'Dinner', logged: false, totals: N(500), items: [] }],
      },
    });
    expect(mergeDay(planned, []).meals.find((m) => m.slot === 'dinner')!.planned!.logged).toBe(false);
    const ate = queuedFood('q1', { payload: foodPayload('q1', { slot: 'dinner', source: 'plan', planId: 'p1' }) });
    expect(mergeDay(planned, [ate]).meals.find((m) => m.slot === 'dinner')!.planned!.logged).toBe(true);
    // A search entry in the same slot doesn't count as "ate as planned".
    const other = queuedFood('q2', { payload: foodPayload('q2', { slot: 'dinner' }) });
    expect(mergeDay(planned, [other]).meals.find((m) => m.slot === 'dinner')!.planned!.logged).toBe(false);
  });

  it('orders meals by the day, not by when they were logged', () => {
    const m = mergeDay(day(), [
      queuedFood('a', { payload: foodPayload('a', { slot: 'dinner' }) }),
      queuedFood('b', { payload: foodPayload('b', { slot: 'breakfast' }) }),
    ]);
    expect(m.meals.map((x) => x.slot)).toEqual(['breakfast', 'dinner']);
  });
});

describe('combinedUncertainty', () => {
  it('combines like independent errors', () => {
    expect(combinedUncertainty([])).toBe(0);
    expect(combinedUncertainty([{ nutrients: N(100), uncertaintyPct: 10 }])).toBe(10);
    // √((300·10)² + (300·10)²)/600 ≈ 7.07
    expect(
      combinedUncertainty([
        { nutrients: N(300), uncertaintyPct: 10 },
        { nutrients: N(300), uncertaintyPct: 10 },
      ]),
    ).toBe(7);
  });
});

describe('foodTombstone', () => {
  it('builds a delete payload from the server copy', () => {
    const m = mergeDay(
      day({ meals: [{ slot: 'lunch', name: 'Lunch', entries: [serverEntry('s1')], totals: N(200) }] }),
      [],
    );
    const t = foodTombstone(m.meals[0]!.entries[0]!);
    expect(t.payload).toMatchObject({
      clientId: 's1',
      slot: 'lunch',
      kind: 'recipe',
      quantity: 1,
      source: 'search',
      deleted: true,
    });
  });
});

describe('dayFromPlan', () => {
  const plan = {
    id: 'p1',
    display: { showCalorieNumbers: true, showWaterTarget: true },
    targets: { kcal: 1900, proteinG: 90, carbsG: 230, fatG: 55, fibreG: 30, waterMl: 2500 },
    days: [
      {
        localDate: '2026-12-23',
        meals: [
          {
            slot: 'breakfast',
            name: 'Breakfast',
            totals: N(300),
            items: [
              {
                index: 0,
                itemId: 'r1',
                kind: 'recipe',
                name: 'Poha',
                servingKey: 'plate',
                servingLabel: '1 plate',
                quantity: 1,
                grams: 200,
                nutrients: N(300, 6),
              },
            ],
          },
        ],
      },
    ],
  } as unknown as MealPlan;

  it('builds an empty logged day with the plan meals and targets', () => {
    const d = dayFromPlan(plan, '2026-12-23')!;
    expect(d.planned?.planId).toBe('p1');
    expect(d.planned?.meals[0]?.items[0]?.name).toBe('Poha');
    expect(d.progress.kcal?.target).toBe(1900);
    expect(d.water.targetMl).toBe(2500);
    expect(mergeDay(d, []).meals.map((m) => m.slot)).toEqual(['breakfast']);
  });

  it('returns null for a date outside the plan', () => {
    expect(dayFromPlan(plan, '2027-01-05')).toBeNull();
  });
});

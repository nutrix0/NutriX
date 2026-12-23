/// <reference types="jest" />
import { ApiError, type Problem } from '@nutrix/api';
import { createNutritionOutbox, entryPathOf, type OutboxData } from '../outbox';
import type { FoodSyncEntry, SyncResult, WaterSyncEntry } from '../types';
import { foodPayload, preview } from './fixtures';

function memoryStorage(initial?: OutboxData) {
  const map = new Map<string, unknown>();
  if (initial) map.set('nutrix.nutrition.outbox', initial);
  return {
    map,
    get: async <T>(k: string) => (map.has(k) ? (structuredClone(map.get(k)) as T) : null),
    set: async (k: string, v: unknown) => {
      map.set(k, structuredClone(v));
    },
  };
}

type Status = SyncResult['foodResults'][number]['status'];
const result = (
  food: FoodSyncEntry[],
  water: WaterSyncEntry[] = [],
  statusOf: (id: string) => Status = () => 'created',
): SyncResult => ({
  foodResults: food.map((f) => ({
    clientId: f.clientId,
    status: statusOf(f.clientId),
    id: null,
    entry: null,
    errors: [],
  })),
  waterResults: water.map((w) => ({ clientId: w.clientId, status: statusOf(w.clientId), id: null, errors: [] })),
});

const problem = (status: number, code: Problem['code'], errors?: Problem['errors']): Problem => ({
  type: 't',
  title: 'x',
  status,
  code,
  ...(errors ? { errors } : {}),
});

function setup(send: jest.Mock, initial?: OutboxData) {
  const storage = memoryStorage(initial);
  let n = 0;
  const onSynced = jest.fn();
  const outbox = createNutritionOutbox({
    storage,
    send,
    newKey: () => `key-${++n}`,
    now: () => `2026-12-23T10:00:${String(n).padStart(2, '0')}.000Z`,
    onSynced,
  });
  return { outbox, storage, onSynced };
}

const water = (clientId: string): WaterSyncEntry => ({
  clientId,
  localDate: '2026-12-23',
  ml: 250,
  loggedAt: '2026-12-23T08:00:00.000Z',
  clientUpdatedAt: '2026-12-23T08:00:00.000Z',
});

describe('entryPathOf', () => {
  it('maps server error paths to entries', () => {
    expect(entryPathOf('body.foodEntries.3.quantity')).toEqual({ list: 'food', index: 3, path: 'quantity' });
    expect(entryPathOf('waterEntries.0')).toEqual({ list: 'water', index: 0, path: '' });
    expect(entryPathOf('body.other')).toBeNull();
  });
});

describe('nutrition outbox', () => {
  it('sends food and water together with a persisted Idempotency-Key, then clears them', async () => {
    const send = jest.fn(async (b: { food: FoodSyncEntry[]; water: WaterSyncEntry[] }, _key?: string) =>
      result(b.food, b.water),
    );
    const { outbox, storage, onSynced } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('f1'), preview('Dal'));
    await outbox.enqueueWater('u1', water('w1'));
    await outbox.flush('u1');
    expect(send).toHaveBeenCalledTimes(1);
    const [batch, key] = send.mock.calls[0]!;
    expect(key).toBe('key-1');
    expect(batch.food.map((f: FoodSyncEntry) => f.clientId)).toEqual(['f1']);
    expect(batch.water.map((w: WaterSyncEntry) => w.clientId)).toEqual(['w1']);
    expect(onSynced).toHaveBeenCalledTimes(1);
    expect(outbox.entriesFor('u1')).toEqual([]);
    expect((storage.map.get('nutrix.nutrition.outbox') as OutboxData).batch).toBeNull();
  });

  it('keeps entries in the queue until onSynced has finished (no flicker)', async () => {
    const send = jest.fn(async (b: { food: FoodSyncEntry[] }, _key?: string) => result(b.food));
    const { outbox, onSynced } = setup(send);
    let seenDuringRefetch = -1;
    onSynced.mockImplementation(async () => {
      seenDuringRefetch = outbox.entriesFor('u1').length;
    });
    await outbox.enqueueFood('u1', foodPayload('f1'), preview('Dal'));
    await outbox.flush('u1');
    expect(seenDuringRefetch).toBe(1);
    expect(outbox.entriesFor('u1')).toHaveLength(0);
  });

  it('retries with the same key after a network failure, even after a restart', async () => {
    const send = jest.fn().mockRejectedValueOnce(new ApiError(0, null, 'Network error'));
    const first = setup(send);
    await first.outbox.enqueueFood('u1', foodPayload('f1'), preview('Dal'));
    await first.outbox.flush('u1');
    expect(first.outbox.entriesFor('u1')).toHaveLength(1);
    expect(first.outbox.getSnapshot().lastError?.status).toBe(0);

    // "Restart": a fresh outbox over the same storage replays the persisted batch.
    const saved = first.storage.map.get('nutrix.nutrition.outbox') as OutboxData;
    expect(saved.batch?.key).toBe('key-1');
    const send2 = jest.fn(async (b: { food: FoodSyncEntry[] }, _key?: string) => result(b.food));
    const second = setup(send2, saved);
    await second.outbox.flush('u1');
    expect(send2.mock.calls[0]![1]).toBe('key-1');
    expect(second.outbox.entriesFor('u1')).toHaveLength(0);
  });

  it.each([401, 429, 503])('keeps everything for later on HTTP %s', async (status) => {
    const send = jest.fn().mockRejectedValue(new ApiError(status, problem(status, 'RATE_LIMITED')));
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('f1'), preview('Dal'));
    await outbox.flush('u1');
    expect(outbox.entriesFor('u1')[0]?.status).toBe('pending');
  });

  it('marks rejected entries as failed with the server errors; the rest go through', async () => {
    const send = jest.fn(async (b: { food: FoodSyncEntry[] }, _key?: string) => ({
      ...result(b.food, [], (id) => (id === 'bad' ? 'rejected' : 'created')),
      foodResults: b.food.map((f) => ({
        clientId: f.clientId,
        status: f.clientId === 'bad' ? ('rejected' as const) : ('created' as const),
        id: null,
        entry: null,
        errors: f.clientId === 'bad' ? [{ path: 'itemId', message: 'Unknown food' }] : [],
      })),
    }));
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('good'), preview('Dal'));
    await outbox.enqueueFood('u1', foodPayload('bad'), preview('Mystery'));
    await outbox.flush('u1');
    const left = outbox.entriesFor('u1');
    expect(left.map((e) => [e.clientId, e.status])).toEqual([['bad', 'failed']]);
    expect(left[0]?.errors).toEqual([{ path: 'itemId', message: 'Unknown food' }]);
    // A failed entry is not resent until retried.
    send.mockClear();
    await outbox.flush('u1');
    expect(send).not.toHaveBeenCalled();
    await outbox.retry('bad');
    await outbox.flush('u1');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('maps a 422 on the whole batch onto the entries named in the error paths', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError(
          400,
          problem(400, 'VALIDATION_FAILED', [{ path: 'body.foodEntries.1.quantity', message: 'Too much' }]),
        ),
      )
      .mockImplementation(async (b: { food: FoodSyncEntry[] }) => result(b.food));
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('a'), preview('A'));
    await outbox.enqueueFood('u1', foodPayload('b', { quantity: 50 }), preview('B'));
    await outbox.flush('u1');
    const byId = Object.fromEntries(outbox.entriesFor('u1').map((e) => [e.clientId, e]));
    expect(byId.b?.status).toBe('failed');
    expect(byId.b?.errors).toEqual([{ path: 'quantity', message: 'Too much' }]);
    // The valid entry stays pending, goes out in the next batch on its own, and succeeds.
    expect(byId.a).toBeUndefined();
    expect(send.mock.calls[1]![0].food.map((f: FoodSyncEntry) => f.clientId)).toEqual(['a']);
  });

  it('records stale results as notices and drops them from the queue', async () => {
    const send = jest.fn(async (b: { food: FoodSyncEntry[] }, _key?: string) => result(b.food, [], () => 'stale'));
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('f1'), preview('Poha'));
    await outbox.flush('u1');
    expect(outbox.entriesFor('u1')).toHaveLength(0);
    expect(outbox.getSnapshot().stale).toEqual([{ userId: 'u1', clientId: 'f1', name: 'Poha' }]);
    await outbox.dismissStale('u1');
    expect(outbox.getSnapshot().stale).toEqual([]);
  });

  it('keeps a newer local edit made while the batch was in flight', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const send = jest.fn(async (b: { food: FoodSyncEntry[] }, _key?: string) => {
      await gate;
      return result(b.food);
    });
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('f1'), preview('Dal'));
    const flushing = outbox.flush('u1');
    await new Promise((r) => setTimeout(r, 0));
    await outbox.enqueueFood(
      'u1',
      foodPayload('f1', { quantity: 2, clientUpdatedAt: '2026-12-23T09:00:00.000Z' }),
      preview('Dal'),
    );
    release();
    await flushing;
    const left = outbox.entriesFor('u1');
    expect(left).toHaveLength(0); // the edit was sent in the following batch
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]![0].food[0]!.quantity).toBe(2);
  });

  it('drops a never-sent entry on delete, but tombstones one the server may have', async () => {
    const send = jest.fn().mockRejectedValueOnce(new ApiError(0, null, 'Network error'));
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('local'), preview('Local'));
    await outbox.remove('u1', 'local');
    expect(outbox.entriesFor('u1')).toHaveLength(0);

    await outbox.enqueueFood('u1', foodPayload('sent'), preview('Sent'));
    await outbox.flush('u1'); // fails offline, but the batch may have reached the server
    await outbox.remove('u1', 'sent');
    const [e] = outbox.entriesFor('u1');
    expect(e?.payload.deleted).toBe(true);
    expect(e?.serverKnown).toBe(true);
  });

  it('queues a tombstone for a synced server entry', async () => {
    const send = jest.fn(async (b: { food: FoodSyncEntry[] }, _key?: string) => result(b.food));
    const { outbox } = setup(send);
    await outbox.remove('u1', 'srv1', { type: 'food', payload: foodPayload('srv1'), preview: preview('Roti') });
    const [e] = outbox.entriesFor('u1');
    expect(e?.payload).toMatchObject({ clientId: 'srv1', deleted: true });
    expect(e?.payload.clientUpdatedAt).not.toBe('2026-12-23T08:00:00.000Z');
    await outbox.flush('u1');
    expect(send.mock.calls[0]![0].food[0]!.deleted).toBe(true);
  });

  it('starts a new batch when the server says the key was reused for something else', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(422, problem(422, 'IDEMPOTENCY_KEY_REUSED')))
      .mockImplementation(async (b: { food: FoodSyncEntry[] }) => result(b.food));
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('f1'), preview('Dal'));
    await outbox.flush('u1');
    expect(send.mock.calls.map((c) => c[1])).toEqual(['key-1', 'key-2']);
    expect(outbox.entriesFor('u1')).toHaveLength(0);
  });

  it('only sends the signed-in user entries', async () => {
    const send = jest.fn(async (b: { food: FoodSyncEntry[] }, _key?: string) => result(b.food));
    const { outbox } = setup(send);
    await outbox.enqueueFood('u1', foodPayload('a'), preview('A'));
    await outbox.enqueueFood('u2', foodPayload('b'), preview('B'));
    await outbox.flush('u1');
    expect(send.mock.calls[0]![0].food.map((f: FoodSyncEntry) => f.clientId)).toEqual(['a']);
    expect(outbox.entriesFor('u2')).toHaveLength(1);
  });
});

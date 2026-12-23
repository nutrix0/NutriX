/// <reference types="jest" />
import { ApiError } from '@nutrix/api';
import { createProgressOutbox, progressPathOf, queueKey } from '../outbox';
import type { BodySyncEntry, ProgressSyncResult, SleepSyncEntry, StepSyncEntry } from '../types';

function memoryStorage() {
  const map = new Map<string, unknown>();
  return {
    map,
    get: async <T>(k: string) => (map.has(k) ? (structuredClone(map.get(k)) as T) : null),
    set: async (k: string, v: unknown) => {
      map.set(k, structuredClone(v));
    },
  };
}

const body = (id: string, over: Partial<BodySyncEntry> = {}): BodySyncEntry => ({
  clientId: id,
  measuredAt: '2026-12-22T02:30:00.000Z',
  localDate: '2026-12-22',
  weightKg: 72,
  source: 'manual',
  clientUpdatedAt: '2026-12-22T02:30:00.000Z',
  ...over,
});
const sleep = (id: string): SleepSyncEntry => ({
  clientId: id,
  localDate: '2026-12-22',
  hours: 7.5,
  source: 'manual',
  clientUpdatedAt: 't',
});
const steps = (date: string, count = 5000): StepSyncEntry => ({
  localDate: date,
  count,
  source: 'manual',
  clientUpdatedAt: 't',
});

type Status = ProgressSyncResult['bodyResults'][number]['status'];
type Batch = { bodyMetrics: BodySyncEntry[]; sleep: SleepSyncEntry[]; steps: StepSyncEntry[] };
type Send = (batch: Batch, key: string) => Promise<ProgressSyncResult>;
const sender = (impl?: (batch: Batch) => Promise<ProgressSyncResult>) =>
  jest.fn<ReturnType<Send>, Parameters<Send>>(impl ? (batch) => impl(batch) : undefined);

function result(
  batch: Batch,
  statusOf: (id: string) => Status = () => 'created',
  newBadges: string[] = [],
): ProgressSyncResult {
  return {
    bodyResults: batch.bodyMetrics.map((b) => ({
      clientId: b.clientId,
      status: statusOf(b.clientId),
      id: null,
      entry: null,
      errors: [],
    })),
    sleepResults: batch.sleep.map((s) => ({
      clientId: s.clientId,
      status: statusOf(s.clientId),
      id: null,
      entry: null,
      errors: [],
    })),
    stepResults: batch.steps.map((s) => ({ key: `${s.localDate}:manual`, status: statusOf(s.localDate), errors: [] })),
    profileWeightKg: null,
    newBadges,
  };
}

function setup(send: jest.Mock<ReturnType<Send>, Parameters<Send>>) {
  const storage = memoryStorage();
  let n = 0;
  let clock = 0;
  const outbox = createProgressOutbox({
    storage,
    send,
    newKey: () => `key-${++n}`,
    now: () => new Date(Date.UTC(2026, 11, 22, 3, 0, clock++)).toISOString(),
  });
  return { outbox, storage };
}

describe('progress outbox', () => {
  it('uploads body, sleep and steps in one batch with an idempotency key', async () => {
    const send = sender(async (batch) => result(batch));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', 'body', body('B1'));
    await outbox.enqueue('u1', 'sleep', sleep('S1'));
    await outbox.enqueue('u1', 'steps', steps('2026-12-22'));
    await outbox.flush('u1');
    expect(send).toHaveBeenCalledTimes(1);
    const [batch, key] = send.mock.calls[0]!;
    expect(key).toBe('key-1');
    expect(batch.bodyMetrics.map((b: BodySyncEntry) => b.clientId)).toEqual(['B1']);
    expect(batch.sleep).toHaveLength(1);
    expect(batch.steps).toHaveLength(1);
    expect(outbox.entriesFor('u1')).toEqual([]);
  });

  it('keeps one step row per day: a second count replaces the first', async () => {
    const send = sender(async (batch) => result(batch));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', 'steps', steps('2026-12-22', 3000));
    await outbox.enqueue('u1', 'steps', steps('2026-12-22', 8000));
    expect(outbox.entriesFor('u1')).toHaveLength(1);
    await outbox.flush('u1');
    expect(send.mock.calls[0]![0].steps).toEqual([steps('2026-12-22', 8000)]);
  });

  it('keeps everything when offline and replays the same key later', async () => {
    const send = sender().mockRejectedValueOnce(new ApiError(0, null, 'Network error'));
    send.mockImplementation(async (batch) => result(batch));
    const { outbox, storage } = setup(send);
    await outbox.enqueue('u1', 'body', body('B1'));
    await outbox.flush('u1');
    expect(outbox.getSnapshot().lastError?.status).toBe(0);
    expect(outbox.entriesFor('u1')).toHaveLength(1);
    expect((storage.map.get('nutrix.progress.outbox') as { batch: { key: string } }).batch.key).toBe('key-1');
    await outbox.flush('u1');
    expect(send.mock.calls[1]![1]).toBe('key-1');
    expect(outbox.entriesFor('u1')).toEqual([]);
  });

  it('marks rejected entries as failed with the server errors', async () => {
    const send = sender(async (batch) => {
      const r = result(batch, (id) => (id === 'B2' ? 'rejected' : 'created'));
      r.bodyResults[1]!.errors = [{ path: 'weightKg', message: 'Too low' }];
      return r;
    });
    const { outbox } = setup(send);
    await outbox.enqueue('u1', 'body', body('B1'));
    await outbox.enqueue('u1', 'body', body('B2', { weightKg: 10 }));
    await outbox.flush('u1');
    const left = outbox.entriesFor('u1');
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({
      key: 'body:B2',
      status: 'failed',
      errors: [{ path: 'weightKg', message: 'Too low' }],
    });
    await outbox.retry('body:B2');
    expect(outbox.entriesFor('u1')[0]!.status).toBe('pending');
    await outbox.discard('body:B2');
    expect(outbox.entriesFor('u1')).toEqual([]);
  });

  it('maps a whole-request 400 back onto the entries it names', async () => {
    const send = sender().mockRejectedValueOnce(
      new ApiError(400, {
        type: 't',
        title: 'Invalid',
        status: 400,
        code: 'VALIDATION_FAILED',
        errors: [{ path: 'body.sleep.0.hours', message: 'Too long' }],
      }),
    );
    send.mockImplementation(async (batch) => result(batch));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', 'body', body('B1'));
    await outbox.enqueue('u1', 'sleep', sleep('S1'));
    await outbox.flush('u1');
    // The named entry fails; the other one goes up in the next batch.
    expect(outbox.entriesFor('u1')).toEqual([
      expect.objectContaining({ key: 'sleep:S1', status: 'failed', errors: [{ path: 'hours', message: 'Too long' }] }),
    ]);
    expect(send.mock.calls[1]![0].bodyMetrics[0]!.clientId).toBe('B1');
  });

  it('drops a never-sent entry on delete, and tombstones one the server may have', async () => {
    const send = sender(async (batch) => result(batch));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', 'body', body('B1'));
    await outbox.remove('u1', 'body', body('B1'));
    expect(outbox.entriesFor('u1')).toEqual([]);
    await outbox.remove('u1', 'body', body('FROM_SERVER'));
    const [t] = outbox.entriesFor('u1');
    expect(t).toMatchObject({ key: 'body:FROM_SERVER', serverKnown: true });
    expect(t!.payload).toMatchObject({ deleted: true, weightKg: 72 });
    await outbox.flush('u1');
    expect(send.mock.calls[0]![0].bodyMetrics[0]!.deleted).toBe(true);
  });

  it('keeps an entry edited while its upload was in flight', async () => {
    let edit: (() => Promise<void>) | null = null;
    const send = sender(async (batch) => {
      await edit?.();
      return result(batch);
    });
    const { outbox } = setup(send);
    await outbox.enqueue('u1', 'body', body('B1'));
    edit = () => outbox.enqueue('u1', 'body', body('B1', { weightKg: 71, clientUpdatedAt: 'later' }));
    await outbox.flush('u1');
    // The edit went in after the first batch was sent; the second pass uploads it.
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]![0].bodyMetrics[0]!.weightKg).toBe(71);
  });

  it('collects new badges per user until they have been shown', async () => {
    const send = sender(async (batch) => result(batch, () => 'created', ['first_weigh_in']));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', 'body', body('B1'));
    await outbox.flush('u1');
    expect(outbox.getSnapshot().celebrate).toEqual([{ userId: 'u1', codes: ['first_weigh_in'] }]);
    await outbox.celebrated('u1');
    expect(outbox.getSnapshot().celebrate).toEqual([]);
  });

  it("does not send another account's entries", async () => {
    const send = sender(async (batch) => result(batch));
    const { outbox } = setup(send);
    await outbox.enqueue('u2', 'body', body('B9'));
    await outbox.flush('u1');
    expect(send).not.toHaveBeenCalled();
    expect(outbox.entriesFor('u2')).toHaveLength(1);
  });

  it('parses error paths and builds queue keys', () => {
    expect(progressPathOf('body.bodyMetrics.3.weightKg')).toEqual({ kind: 'body', index: 3, path: 'weightKg' });
    expect(progressPathOf('steps.0')).toEqual({ kind: 'steps', index: 0, path: '' });
    expect(progressPathOf('foodEntries.1')).toBeNull();
    expect(queueKey('steps', steps('2026-12-01'))).toBe('steps:2026-12-01');
    expect(queueKey('sleep', sleep('S1'))).toBe('sleep:S1');
  });
});

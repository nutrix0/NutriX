/// <reference types="jest" />
import { ApiError, type Problem } from '@nutrix/api';
import { createOutbox, sessionIndexOf, type OutboxData } from '../outbox';
import type { SyncResult, SyncSession } from '../types';

function memoryStorage(initial?: OutboxData) {
  const map = new Map<string, unknown>();
  if (initial) map.set('nutrix.workouts.outbox', initial);
  return {
    map,
    get: async <T>(k: string) => (map.has(k) ? (structuredClone(map.get(k)) as T) : null),
    set: async (k: string, v: unknown) => {
      map.set(k, structuredClone(v));
    },
  };
}

const session = (clientId: string, updatedAt = '2026-12-23T10:00:00.000Z'): SyncSession => ({
  clientId,
  startedAt: '2026-12-23T09:00:00.000Z',
  endedAt: '2026-12-23T09:45:00.000Z',
  status: 'completed',
  exercises: [{ exerciseId: '665f1c2e8a1b2c3d4e5f6a7b', sets: [{ clientSetId: 's1', setType: 'working', reps: 10 }] }],
  clientUpdatedAt: updatedAt,
});

const ok = (
  sessions: SyncSession[],
  statusOf: (id: string) => SyncResult['results'][number]['status'] = () => 'created',
): SyncResult => ({
  results: sessions.map((s) => ({
    clientId: s.clientId,
    status: statusOf(s.clientId),
    id: `srv-${s.clientId}`,
    totals: null,
    errors: [],
  })),
  newRecords: [],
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
  const outbox = createOutbox({
    storage,
    send,
    newKey: () => `key-${++n}`,
    now: () => `2026-12-23T10:00:${String(n).padStart(2, '0')}.000Z`,
    onSynced,
  });
  return { outbox, storage, onSynced };
}

const A = '01JFZ3W8T6Q2V9X4K7M1N5P8RA';
const B = '01JFZ3W8T6Q2V9X4K7M1N5P8RB';

describe('outbox', () => {
  it('uploads queued sessions with an idempotency key and clears them', async () => {
    const send = jest.fn(async (s: SyncSession[], _key: string) => ok(s));
    const { outbox, onSynced } = setup(send);
    await outbox.enqueue('u1', session(A), 'Upper');
    await outbox.enqueue('u1', session(B), 'Lower');
    await outbox.flush('u1');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0].map((s: SyncSession) => s.clientId)).toEqual([A, B]);
    expect(send.mock.calls[0]![1]).toBe('key-1');
    expect(outbox.entriesFor('u1')).toEqual([]);
    expect(outbox.outcome(A)?.id).toBe(`srv-${A}`);
    expect(onSynced).toHaveBeenCalledTimes(1);
  });

  it('keeps the batch and its key when offline, and replays the same key later (even after a restart)', async () => {
    const send = jest.fn().mockRejectedValueOnce(new ApiError(0, null, 'Network error'));
    const { outbox, storage } = setup(send);
    await outbox.enqueue('u1', session(A), null);
    await outbox.flush('u1');
    expect(outbox.entriesFor('u1')).toHaveLength(1);
    expect(outbox.getSnapshot().lastError?.status).toBe(0);
    const persisted = storage.map.get('nutrix.workouts.outbox') as OutboxData;
    expect(persisted.batch?.key).toBe('key-1');

    // New process: same storage, fresh outbox.
    const send2 = jest.fn(async (s: SyncSession[]) => ok(s));
    const restarted = createOutbox({
      storage,
      send: send2,
      newKey: () => 'other',
      now: () => '2026-12-23T11:00:00.000Z',
    });
    await restarted.flush('u1');
    expect(send2).toHaveBeenCalledWith([expect.objectContaining({ clientId: A })], 'key-1');
    expect(restarted.entriesFor('u1')).toEqual([]);
  });

  it.each([429, 500, 503, 401])('keeps everything on HTTP %s', async (status) => {
    const send = jest.fn().mockRejectedValue(new ApiError(status, problem(status, 'RATE_LIMITED')));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', session(A), null);
    await outbox.flush('u1');
    expect(outbox.entriesFor('u1')[0]?.status).toBe('pending');
    expect(outbox.getSnapshot().batch).not.toBeNull();
  });

  it('marks rejected sessions failed with the server errors, removes stale ones with a notice', async () => {
    const send = jest.fn(async (s: SyncSession[]): Promise<SyncResult> => ({
      results: [
        { clientId: A, status: 'rejected', id: null, totals: null, errors: [{ path: 'endedAt', message: 'too long' }] },
        { clientId: B, status: 'stale', id: 'x', totals: null, errors: [] },
      ],
      newRecords: [],
    }));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', session(A), 'Push');
    await outbox.enqueue('u1', session(B), 'Pull');
    await outbox.flush('u1');
    const [failed] = outbox.entriesFor('u1');
    expect(failed).toMatchObject({ clientId: A, status: 'failed', errors: [{ path: 'endedAt', message: 'too long' }] });
    expect(outbox.getSnapshot().stale).toEqual([{ userId: 'u1', clientId: B, title: 'Pull' }]);
    // Failed sessions aren't resent until the user retries.
    await outbox.flush('u1');
    expect(send).toHaveBeenCalledTimes(1);
    await outbox.retry(A);
    await outbox.flush('u1');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('maps a 400 for the whole batch onto the sessions it names', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError(
          400,
          problem(400, 'VALIDATION_FAILED', [{ path: 'body.sessions.1.exercises.0.exerciseId', message: 'Invalid' }]),
        ),
      )
      .mockImplementation(async (s: SyncSession[]) => ok(s));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', session(A), null);
    await outbox.enqueue('u1', session(B), null);
    await outbox.flush('u1');
    // B failed; A went up in the follow-up batch.
    expect(outbox.entriesFor('u1')).toEqual([
      expect.objectContaining({
        clientId: B,
        status: 'failed',
        errors: [{ path: 'exercises.0.exerciseId', message: 'Invalid' }],
      }),
    ]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].map((s: SyncSession) => s.clientId)).toEqual([A]);
  });

  it('starts a new batch when the key was reused with a different body', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(422, problem(422, 'IDEMPOTENCY_KEY_REUSED')))
      .mockImplementation(async (s: SyncSession[]) => ok(s));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', session(A), null);
    await outbox.flush('u1');
    expect(send.mock.calls.map((c) => c[1])).toEqual(['key-1', 'key-2']);
    expect(outbox.entriesFor('u1')).toEqual([]);
  });

  it('does not drop an edit made while the older version was uploading', async () => {
    let release!: () => void;
    let calls = 0;
    const send = jest.fn((s: SyncSession[]) => {
      calls += 1;
      if (calls > 1) return Promise.resolve(ok(s));
      return new Promise<SyncResult>((resolve) => {
        release = () => resolve(ok(s));
      });
    });
    const { outbox } = setup(send);
    await outbox.enqueue('u1', session(A, '2026-12-23T10:00:00.000Z'), null);
    const flushing = outbox.flush('u1');
    await new Promise((r) => setTimeout(r, 0));
    await outbox.enqueue('u1', session(A, '2026-12-23T10:05:00.000Z'), null);
    release();
    await flushing;
    // The edited version went up in a second batch of the same flush.
    expect(send).toHaveBeenCalledTimes(2);
    expect((send.mock.calls[1]?.[0] as SyncSession[])[0]?.clientUpdatedAt).toBe('2026-12-23T10:05:00.000Z');
    expect(outbox.entriesFor('u1')).toEqual([]);
  });

  it("never uploads one user's sessions with another user's token", async () => {
    const send = jest.fn(async (s: SyncSession[]) => ok(s));
    const { outbox } = setup(send);
    await outbox.enqueue('u1', session(A), null);
    await outbox.flush('u2');
    expect(send).not.toHaveBeenCalled();
    expect(outbox.entriesFor('u1')).toHaveLength(1);
  });

  it('batches at most 20 sessions per request', async () => {
    const send = jest.fn(async (s: SyncSession[]) => ok(s));
    const { outbox } = setup(send);
    for (let i = 0; i < 25; i++)
      await outbox.enqueue('u1', session(`01JFZ3W8T6Q2V9X4K7M1N5P${String(i).padStart(3, '0')}`), null);
    await outbox.flush('u1');
    expect(send.mock.calls.map((c) => (c[0] as SyncSession[]).length)).toEqual([20, 5]);
  });

  it('parses session indexes from error paths', () => {
    expect(sessionIndexOf('body.sessions.3.exercises.0')).toBe(3);
    expect(sessionIndexOf('sessions.0')).toBe(0);
    expect(sessionIndexOf('body.other')).toBeNull();
  });
});

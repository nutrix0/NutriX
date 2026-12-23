/**
 * Offline outbox for weigh-ins/measurements, sleep and steps (same protocol as the workout and nutrition outboxes).
 *
 * - Body metrics and sleep have a ULID `clientId`; steps are one row per day (`localDate`, manual source).
 * - Adds, edits and deletes (tombstones, `deleted: true`) are queued per user and uploaded to POST /v1/progress/sync
 *   in batches with an Idempotency-Key. The batch and its key are persisted *before* sending and kept until the
 *   server answers definitively, so a retry after a crash replays the same request.
 * - Per-entry results: created/updated/unchanged/stale → done; rejected → kept as failed with the server's errors.
 * - Offline, 401, 429, 5xx and "request in progress" keep everything for the next attempt.
 * - Badges earned by an upload are kept until the app has shown them (`celebrate`).
 *
 * No React Native imports: storage, transport, clock and ids are injected so this is unit-testable.
 */
import { ApiError } from '@nutrix/api';
import type { BodySyncEntry, ProgressSyncResult, SleepSyncEntry, StepSyncEntry } from './types';

export const BATCH_SIZE = 50;
const MAX_BATCHES_PER_FLUSH = 10;

export type ProgressKind = 'body' | 'sleep' | 'steps';
type PayloadOf<K extends ProgressKind> = K extends 'body'
  ? BodySyncEntry
  : K extends 'sleep'
    ? SleepSyncEntry
    : StepSyncEntry;

interface QueuedBase {
  /** `body:<clientId>`, `sleep:<clientId>` or `steps:<localDate>`. */
  key: string;
  userId: string;
  status: 'pending' | 'failed';
  errors: { path: string; message: string }[];
  queuedAt: string;
  /** Has been part of a sent batch (or came from the server): a delete must be a tombstone. */
  serverKnown: boolean;
}
export type QueuedProgress =
  | (QueuedBase & { kind: 'body'; payload: BodySyncEntry })
  | (QueuedBase & { kind: 'sleep'; payload: SleepSyncEntry })
  | (QueuedBase & { kind: 'steps'; payload: StepSyncEntry });

export interface PendingProgressBatch {
  userId: string;
  key: string;
  bodyMetrics: BodySyncEntry[];
  sleep: SleepSyncEntry[];
  steps: StepSyncEntry[];
  createdAt: string;
}

export interface ProgressOutboxData {
  entries: Record<string, QueuedProgress>;
  batch: PendingProgressBatch | null;
  /** Badge codes earned by uploads and not yet shown, per user. */
  celebrate: { userId: string; codes: string[] }[];
  lastSyncedAt: string | null;
}

export interface ProgressOutboxSnapshot extends ProgressOutboxData {
  loaded: boolean;
  syncing: boolean;
  lastError: { status: number; message: string } | null;
}

export interface ProgressOutboxDeps {
  storage: { get<T>(key: string): Promise<T | null>; set(key: string, value: unknown): Promise<void> };
  send: (
    batch: { bodyMetrics: BodySyncEntry[]; sleep: SleepSyncEntry[]; steps: StepSyncEntry[] },
    idempotencyKey: string,
  ) => Promise<ProgressSyncResult>;
  newKey: () => string;
  now: () => string;
  /** Awaited after a successful upload and before the entries leave the queue (refetch first: no flicker). */
  onSynced?: (result: ProgressSyncResult, batch: PendingProgressBatch) => Promise<void> | void;
  storageKey?: string;
}

const EMPTY: ProgressOutboxData = { entries: {}, batch: null, celebrate: [], lastSyncedAt: null };

export const queueKey = (kind: ProgressKind, payload: BodySyncEntry | SleepSyncEntry | StepSyncEntry): string =>
  kind === 'steps' ? `steps:${(payload as StepSyncEntry).localDate}` : `${kind}:${(payload as BodySyncEntry).clientId}`;

const LISTS = { bodyMetrics: 'body', sleep: 'sleep', steps: 'steps' } as const;

/** `body.bodyMetrics.3.weightKg` → { kind: 'body', index: 3, path: 'weightKg' }. */
export function progressPathOf(path: string): { kind: ProgressKind; index: number; path: string } | null {
  const m = /(?:^|\.)(bodyMetrics|sleep|steps)\.(\d+)(?:\.(.*))?$/.exec(path);
  if (!m) return null;
  return { kind: LISTS[m[1] as keyof typeof LISTS], index: Number(m[2]), path: m[3] ?? '' };
}

function keepRetrying(err: ApiError): boolean {
  return (
    err.status === 0 ||
    err.status === 401 ||
    err.status === 429 ||
    err.status >= 500 ||
    err.code === 'IDEMPOTENCY_IN_PROGRESS'
  );
}

export function createProgressOutbox(deps: ProgressOutboxDeps) {
  const KEY = deps.storageKey ?? 'nutrix.progress.outbox';
  let data: ProgressOutboxData = EMPTY;
  let snapshot: ProgressOutboxSnapshot = { ...EMPTY, loaded: false, syncing: false, lastError: null };
  let loading: Promise<void> | null = null;
  let flushing: Promise<void> | null = null;
  let writes: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  function publish(patch: Partial<ProgressOutboxSnapshot> = {}) {
    snapshot = { ...snapshot, ...data, ...patch };
    for (const l of listeners) l();
  }

  function persist(): Promise<void> {
    const copy = data;
    writes = writes.then(() => deps.storage.set(KEY, copy)).catch(() => undefined);
    return writes;
  }

  async function commit(next: ProgressOutboxData, patch: Partial<ProgressOutboxSnapshot> = {}) {
    data = next;
    publish(patch);
    await persist();
  }

  function load(): Promise<void> {
    loading ??= (async () => {
      const stored = await deps.storage.get<ProgressOutboxData>(KEY).catch(() => null);
      data = stored ? { ...EMPTY, ...stored } : EMPTY;
      publish({ loaded: true });
    })();
    return loading;
  }

  /** Queues an add or edit (`opts.serverKnown` when editing something that came from the server). */
  async function enqueue<K extends ProgressKind>(
    userId: string,
    kind: K,
    payload: PayloadOf<K>,
    opts: { serverKnown?: boolean } = {},
  ) {
    await load();
    const key = queueKey(kind, payload);
    const existing = data.entries[key];
    const entry = {
      key,
      kind,
      userId,
      payload,
      status: 'pending',
      errors: [],
      queuedAt: existing?.queuedAt ?? deps.now(),
      serverKnown: opts.serverKnown ?? existing?.serverKnown ?? false,
    } as QueuedProgress;
    await commit({ ...data, entries: { ...data.entries, [key]: entry } });
  }

  /**
   * Deletes an entry. A queued entry the server has never seen is dropped; otherwise a tombstone is queued, from the
   * queued payload or from `serverCopy` (the payload rebuilt from the server's entry).
   */
  async function remove<K extends ProgressKind>(userId: string, kind: K, serverCopy: PayloadOf<K>) {
    await load();
    const key = queueKey(kind, serverCopy);
    const existing = data.entries[key];
    if (existing && existing.userId === userId && !existing.serverKnown) {
      const entries = { ...data.entries };
      delete entries[key];
      await commit({ ...data, entries });
      return;
    }
    const base = existing && existing.userId === userId ? existing.payload : serverCopy;
    await enqueue(userId, kind, { ...base, deleted: true, clientUpdatedAt: deps.now() } as PayloadOf<K>, {
      serverKnown: true,
    });
  }

  function userEntries(userId: string): QueuedProgress[] {
    return Object.values(data.entries)
      .filter((e) => e.userId === userId)
      .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt) || a.key.localeCompare(b.key));
  }

  const sameVersion = (entry: QueuedProgress | undefined, sent: { clientUpdatedAt?: string | null }) =>
    !!entry && entry.payload.clientUpdatedAt === sent.clientUpdatedAt;

  function applyResult(batch: PendingProgressBatch, result: ProgressSyncResult): ProgressOutboxData {
    const entries = { ...data.entries };
    const settle = (
      key: string,
      sent: { clientUpdatedAt?: string | null } | undefined,
      r: { status: string; errors: { path: string; message: string }[] },
    ) => {
      const entry = entries[key];
      if (!sent || !entry || !sameVersion(entry, sent)) return; // edited meanwhile: keep the newer one
      if (r.status === 'rejected') entries[key] = { ...entry, status: 'failed', errors: r.errors };
      else delete entries[key];
    };
    for (const r of result.bodyResults)
      settle(
        `body:${r.clientId}`,
        batch.bodyMetrics.find((b) => b.clientId === r.clientId),
        r,
      );
    for (const r of result.sleepResults)
      settle(
        `sleep:${r.clientId}`,
        batch.sleep.find((s) => s.clientId === r.clientId),
        r,
      );
    for (const r of result.stepResults) {
      const date = r.key.split(':')[0] ?? '';
      settle(
        `steps:${date}`,
        batch.steps.find((s) => s.localDate === date),
        r,
      );
    }
    let celebrate = data.celebrate;
    if (result.newBadges.length) {
      const mine = celebrate.find((c) => c.userId === batch.userId)?.codes ?? [];
      celebrate = [
        ...celebrate.filter((c) => c.userId !== batch.userId),
        { userId: batch.userId, codes: [...new Set([...mine, ...result.newBadges])] },
      ];
    }
    return { ...data, entries, celebrate, batch: null, lastSyncedAt: deps.now() };
  }

  function applyRejection(batch: PendingProgressBatch, err: ApiError): ProgressOutboxData {
    const entries = { ...data.entries };
    const lists = { body: batch.bodyMetrics, sleep: batch.sleep, steps: batch.steps } as const;
    const byKey = new Map<string, { path: string; message: string }[]>();
    for (const e of err.problem?.errors ?? []) {
      const at = progressPathOf(e.path);
      const sent = at ? lists[at.kind][at.index] : undefined;
      if (!at || !sent) continue;
      const key = queueKey(at.kind, sent);
      byKey.set(key, [...(byKey.get(key) ?? []), { path: at.path, message: e.message }]);
    }
    for (const kind of ['body', 'sleep', 'steps'] as const) {
      for (const sent of lists[kind]) {
        const key = queueKey(kind, sent);
        const entry = entries[key];
        if (!entry || !sameVersion(entry, sent)) continue;
        const errors = byKey.size ? byKey.get(key) : [{ path: '', message: err.message }];
        if (errors) entries[key] = { ...entry, status: 'failed', errors };
      }
    }
    return { ...data, entries, batch: null };
  }

  async function runFlush(userId: string) {
    await load();
    for (let n = 0; n < MAX_BATCHES_PER_FLUSH; n++) {
      let batch = data.batch && data.batch.userId === userId ? data.batch : null;
      if (!batch) {
        if (data.batch) return; // another account's batch is in flight; it resumes when they sign in
        const pending = userEntries(userId)
          .filter((e) => e.status === 'pending')
          .slice(0, BATCH_SIZE);
        if (!pending.length) {
          publish({ lastError: null });
          return;
        }
        batch = {
          userId,
          key: deps.newKey(),
          bodyMetrics: pending.flatMap((e) => (e.kind === 'body' ? [e.payload] : [])),
          sleep: pending.flatMap((e) => (e.kind === 'sleep' ? [e.payload] : [])),
          steps: pending.flatMap((e) => (e.kind === 'steps' ? [e.payload] : [])),
          createdAt: deps.now(),
        };
        const entries = { ...data.entries };
        for (const e of pending) entries[e.key] = { ...e, serverKnown: true };
        await commit({ ...data, entries, batch });
      }
      let result: ProgressSyncResult;
      try {
        result = await deps.send({ bodyMetrics: batch.bodyMetrics, sleep: batch.sleep, steps: batch.steps }, batch.key);
      } catch (err) {
        if (!(err instanceof ApiError) || keepRetrying(err)) {
          const status = err instanceof ApiError ? err.status : 0;
          publish({ lastError: { status, message: err instanceof Error ? err.message : String(err) } });
          return;
        }
        if (err.code === 'IDEMPOTENCY_KEY_REUSED') {
          await commit({ ...data, batch: null });
          continue;
        }
        await commit(applyRejection(batch, err), { lastError: { status: err.status, message: err.message } });
        continue;
      }
      try {
        await deps.onSynced?.(result, batch);
      } catch {
        // Refetching is best-effort; the queue still advances.
      }
      await commit(applyResult(batch, result), { lastError: null });
    }
  }

  return {
    load,
    enqueue,
    remove,
    /** Uploads this user's pending entries. Concurrent calls share one run. */
    flush(userId: string): Promise<void> {
      if (flushing) return flushing;
      publish({ syncing: true });
      flushing = runFlush(userId).finally(() => {
        flushing = null;
        publish({ syncing: false });
      });
      return flushing;
    },
    async retry(key: string) {
      await load();
      const e = data.entries[key];
      if (e) await commit({ ...data, entries: { ...data.entries, [key]: { ...e, status: 'pending', errors: [] } } });
    },
    async discard(key: string) {
      await load();
      const entries = { ...data.entries };
      delete entries[key];
      await commit({ ...data, entries });
    },
    /** The badges have been shown. */
    async celebrated(userId: string) {
      await load();
      await commit({ ...data, celebrate: data.celebrate.filter((c) => c.userId !== userId) });
    },
    entriesFor: (userId: string) => userEntries(userId),
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type ProgressOutbox = ReturnType<typeof createProgressOutbox>;

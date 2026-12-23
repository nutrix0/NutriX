/**
 * Offline outbox for food and water entries (same protocol as the workout outbox).
 *
 * - Every entry has a ULID `clientId`; adds, edits and deletes (tombstones, `deleted: true`) are queued per user.
 * - Uploads go to POST /v1/nutrition/sync in batches with an Idempotency-Key. The batch and its key are persisted
 *   *before* sending and kept until the server gives a definitive answer, so a retry after a crash replays the same
 *   request.
 * - Per-entry results: created/updated/unchanged → done; stale (another device's newer edit won) → done, with a
 *   notice; rejected → kept as failed with the server's errors.
 * - Offline, 401, 429, 5xx and "request in progress" keep everything for the next attempt.
 * - Deleting something the server has never seen just drops it; anything that may have reached the server becomes
 *   a tombstone.
 *
 * No React Native imports: storage, transport, clock and ids are injected so this is unit-testable.
 */
import { ApiError } from '@nutrix/api';
import type { FoodSyncEntry, Nutrients, SyncResult, WaterSyncEntry } from './types';

export const BATCH_SIZE = 50;
const MAX_BATCHES_PER_FLUSH = 10;
const STALE_KEPT = 20;

/** What the app shows for a queued food entry until the server's numbers arrive. */
export interface FoodPreview {
  name: string | null;
  servingLabel: string | null;
  nutrients: Nutrients;
  uncertaintyPct: number;
}

interface QueuedBase {
  userId: string;
  clientId: string;
  status: 'pending' | 'failed';
  errors: { path: string; message: string }[];
  queuedAt: string;
  /** Has been part of a sent batch (or came from the server): a delete must be a tombstone. */
  serverKnown: boolean;
}
export interface QueuedFood extends QueuedBase {
  type: 'food';
  payload: FoodSyncEntry;
  preview: FoodPreview;
}
export interface QueuedWater extends QueuedBase {
  type: 'water';
  payload: WaterSyncEntry;
}
export type QueuedEntry = QueuedFood | QueuedWater;

export interface PendingBatch {
  userId: string;
  key: string;
  food: FoodSyncEntry[];
  water: WaterSyncEntry[];
  createdAt: string;
}

export interface StaleNotice {
  userId: string;
  clientId: string;
  name: string | null;
}

export interface OutboxData {
  entries: Record<string, QueuedEntry>;
  batch: PendingBatch | null;
  stale: StaleNotice[];
  lastSyncedAt: string | null;
}

export interface OutboxSnapshot extends OutboxData {
  loaded: boolean;
  syncing: boolean;
  lastError: { status: number; message: string } | null;
}

export interface OutboxStorage {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
}

export interface OutboxDeps {
  storage: OutboxStorage;
  send: (batch: { food: FoodSyncEntry[]; water: WaterSyncEntry[] }, idempotencyKey: string) => Promise<SyncResult>;
  newKey: () => string;
  now: () => string;
  /**
   * Awaited after a successful upload and *before* the entries leave the queue, so the app can refetch the day
   * first and nothing flickers out of view.
   */
  onSynced?: (result: SyncResult, batch: PendingBatch) => Promise<void> | void;
  storageKey?: string;
}

const EMPTY: OutboxData = { entries: {}, batch: null, stale: [], lastSyncedAt: null };

/** `body.foodEntries.3.quantity` → { list: 'food', index: 3, path: 'quantity' }. */
export function entryPathOf(path: string): { list: 'food' | 'water'; index: number; path: string } | null {
  const m = /(?:^|\.)(foodEntries|waterEntries)\.(\d+)(?:\.(.*))?$/.exec(path);
  if (!m) return null;
  return { list: m[1] === 'foodEntries' ? 'food' : 'water', index: Number(m[2]), path: m[3] ?? '' };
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

export function createNutritionOutbox(deps: OutboxDeps) {
  const KEY = deps.storageKey ?? 'nutrix.nutrition.outbox';
  let data: OutboxData = EMPTY;
  let snapshot: OutboxSnapshot = { ...EMPTY, loaded: false, syncing: false, lastError: null };
  let loading: Promise<void> | null = null;
  let flushing: Promise<void> | null = null;
  let writes: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  function publish(patch: Partial<OutboxSnapshot> = {}) {
    snapshot = { ...snapshot, ...data, ...patch };
    for (const l of listeners) l();
  }

  function persist(): Promise<void> {
    const copy = data;
    writes = writes.then(() => deps.storage.set(KEY, copy)).catch(() => undefined);
    return writes;
  }

  async function commit(next: OutboxData, patch: Partial<OutboxSnapshot> = {}) {
    data = next;
    publish(patch);
    await persist();
  }

  function load(): Promise<void> {
    loading ??= (async () => {
      const stored = await deps.storage.get<OutboxData>(KEY).catch(() => null);
      data = stored ? { ...EMPTY, ...stored } : EMPTY;
      publish({ loaded: true });
    })();
    return loading;
  }

  function put(entry: QueuedEntry) {
    return commit({ ...data, entries: { ...data.entries, [entry.clientId]: entry } });
  }

  async function enqueueFood(
    userId: string,
    payload: FoodSyncEntry,
    preview: FoodPreview,
    opts: { serverKnown?: boolean } = {},
  ) {
    await load();
    const existing = data.entries[payload.clientId];
    await put({
      type: 'food',
      userId,
      clientId: payload.clientId,
      payload,
      preview,
      status: 'pending',
      errors: [],
      queuedAt: existing?.queuedAt ?? deps.now(),
      serverKnown: opts.serverKnown ?? existing?.serverKnown ?? false,
    });
  }

  async function enqueueWater(userId: string, payload: WaterSyncEntry, opts: { serverKnown?: boolean } = {}) {
    await load();
    const existing = data.entries[payload.clientId];
    await put({
      type: 'water',
      userId,
      clientId: payload.clientId,
      payload,
      status: 'pending',
      errors: [],
      queuedAt: existing?.queuedAt ?? deps.now(),
      serverKnown: opts.serverKnown ?? existing?.serverKnown ?? false,
    });
  }

  /**
   * Deletes an entry. A queued entry the server has never seen is simply dropped. Otherwise a tombstone is queued:
   * from the queued payload if there is one, else from `serverTombstone` (built from the server's copy).
   */
  async function remove(
    userId: string,
    clientId: string,
    serverTombstone?:
      { type: 'food'; payload: FoodSyncEntry; preview: FoodPreview } | { type: 'water'; payload: WaterSyncEntry },
  ) {
    await load();
    const existing = data.entries[clientId];
    const now = deps.now();
    if (existing && existing.userId === userId) {
      if (!existing.serverKnown) {
        const entries = { ...data.entries };
        delete entries[clientId];
        await commit({ ...data, entries });
        return;
      }
      const payload = { ...existing.payload, deleted: true, clientUpdatedAt: now };
      await put({ ...existing, payload, status: 'pending', errors: [] } as QueuedEntry);
      return;
    }
    if (!serverTombstone) return;
    if (serverTombstone.type === 'food') {
      await enqueueFood(
        userId,
        { ...serverTombstone.payload, deleted: true, clientUpdatedAt: now },
        serverTombstone.preview,
        { serverKnown: true },
      );
    } else {
      await enqueueWater(
        userId,
        { ...serverTombstone.payload, deleted: true, clientUpdatedAt: now },
        { serverKnown: true },
      );
    }
  }

  function userEntries(userId: string): QueuedEntry[] {
    return Object.values(data.entries)
      .filter((e) => e.userId === userId)
      .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt) || a.clientId.localeCompare(b.clientId));
  }

  const sameVersion = (entry: QueuedEntry | undefined, sentUpdatedAt: string | null | undefined) =>
    !!entry && entry.payload.clientUpdatedAt === sentUpdatedAt;

  function applyResult(batch: PendingBatch, result: SyncResult): OutboxData {
    const entries = { ...data.entries };
    const stale = [...data.stale];
    const handle = (
      r: { clientId: string; status: string; errors: { path: string; message: string }[] },
      sent: FoodSyncEntry | WaterSyncEntry | undefined,
    ) => {
      const entry = entries[r.clientId];
      if (!sent || !sameVersion(entry, sent.clientUpdatedAt) || !entry) return; // edited meanwhile: keep the newer one
      if (r.status === 'rejected') {
        entries[r.clientId] = { ...entry, status: 'failed', errors: r.errors };
        return;
      }
      delete entries[r.clientId];
      if (r.status === 'stale') {
        stale.push({
          userId: batch.userId,
          clientId: r.clientId,
          name: entry.type === 'food' ? entry.preview.name : null,
        });
      }
    };
    for (const r of result.foodResults)
      handle(
        r,
        batch.food.find((f) => f.clientId === r.clientId),
      );
    for (const r of result.waterResults)
      handle(
        r,
        batch.water.find((w) => w.clientId === r.clientId),
      );
    return { ...data, entries, stale: stale.slice(-STALE_KEPT), batch: null, lastSyncedAt: deps.now() };
  }

  function applyRejection(batch: PendingBatch, err: ApiError): OutboxData {
    const entries = { ...data.entries };
    const byEntry = new Map<string, { path: string; message: string }[]>();
    for (const e of err.problem?.errors ?? []) {
      const at = entryPathOf(e.path);
      if (!at) continue;
      const sent = at.list === 'food' ? batch.food[at.index] : batch.water[at.index];
      if (!sent) continue;
      byEntry.set(sent.clientId, [...(byEntry.get(sent.clientId) ?? []), { path: at.path, message: e.message }]);
    }
    for (const sent of [...batch.food, ...batch.water]) {
      const entry = entries[sent.clientId];
      if (!entry || !sameVersion(entry, sent.clientUpdatedAt)) continue;
      const errors = byEntry.size ? byEntry.get(sent.clientId) : [{ path: '', message: err.message }];
      if (errors) entries[sent.clientId] = { ...entry, status: 'failed', errors };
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
          food: pending.flatMap((e) => (e.type === 'food' ? [e.payload] : [])),
          water: pending.flatMap((e) => (e.type === 'water' ? [e.payload] : [])),
          createdAt: deps.now(),
        };
        // Persist the key with the batch before sending, and remember these entries may now be on the server.
        const entries = { ...data.entries };
        for (const e of pending) entries[e.clientId] = { ...e, serverKnown: true };
        await commit({ ...data, entries, batch });
      }
      let result: SyncResult;
      try {
        result = await deps.send({ food: batch.food, water: batch.water }, batch.key);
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
    enqueueFood,
    enqueueWater,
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
    async retry(clientId: string) {
      await load();
      const e = data.entries[clientId];
      if (!e) return;
      await put({ ...e, status: 'pending', errors: [] });
    },
    /** Drops a failed entry from this phone. */
    async discard(clientId: string) {
      await load();
      const entries = { ...data.entries };
      delete entries[clientId];
      await commit({ ...data, entries });
    },
    async dismissStale(userId: string) {
      await load();
      await commit({ ...data, stale: data.stale.filter((s) => s.userId !== userId) });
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

export type NutritionOutbox = ReturnType<typeof createNutritionOutbox>;

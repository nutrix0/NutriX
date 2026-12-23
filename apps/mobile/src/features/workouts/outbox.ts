/**
 * Offline outbox for workout sessions.
 *
 * - Finished (or edited) sessions are queued per user, keyed by their ULID `clientId`.
 * - Uploads go in batches of ≤ 20 with an Idempotency-Key. The batch and its key are persisted *before* sending
 *   and kept until the server gives a definitive answer, so a retry after a crash or timeout replays the same
 *   request instead of creating a new one.
 * - Per-session results: created/updated/unchanged → done; stale → done, with a notice; rejected → kept as failed
 *   with the server's errors so the user can see them (and discard).
 * - Offline, 429, 5xx, 401 and "request in progress" keep everything for the next attempt.
 *
 * No React Native imports: storage, transport, clock and ids are injected so this is unit-testable.
 */
import { ApiError } from '@nutrix/api';
import type { NewRecord, SyncResult, SyncSession } from './types';

export const BATCH_SIZE = 20;
const RESULTS_KEPT = 20;
const MAX_BATCHES_PER_FLUSH = 10;

export interface OutboxEntry {
  userId: string;
  clientId: string;
  session: SyncSession;
  title: string | null;
  status: 'pending' | 'failed';
  errors: { path: string; message: string }[];
  queuedAt: string;
  attempts: number;
}

export interface PendingBatch {
  userId: string;
  key: string;
  sessions: SyncSession[];
  createdAt: string;
}

export interface SyncOutcome {
  clientId: string;
  status: SyncResult['results'][number]['status'];
  id: string | null;
  newRecords: NewRecord[];
  at: string;
}

export interface OutboxData {
  entries: Record<string, OutboxEntry>;
  batch: PendingBatch | null;
  stale: { userId: string; clientId: string; title: string | null }[];
  outcomes: Record<string, SyncOutcome>;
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
  send: (sessions: SyncSession[], idempotencyKey: string) => Promise<SyncResult>;
  newKey: () => string;
  now: () => string;
  onSynced?: (result: SyncResult) => void;
  storageKey?: string;
}

const EMPTY: OutboxData = { entries: {}, batch: null, stale: [], outcomes: {}, lastSyncedAt: null };

/** Index of the session a validation error path points at: `body.sessions.3.exercises…` → 3. */
export function sessionIndexOf(path: string): number | null {
  const m = /(?:^|\.)sessions\.(\d+)(?:\.|$)/.exec(path);
  return m ? Number(m[1]) : null;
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

export function createOutbox(deps: OutboxDeps) {
  const KEY = deps.storageKey ?? 'nutrix.workouts.outbox';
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

  function userEntries(userId: string): OutboxEntry[] {
    return Object.values(data.entries)
      .filter((e) => e.userId === userId)
      .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  }

  async function enqueue(userId: string, session: SyncSession, title: string | null) {
    await load();
    const existing = data.entries[session.clientId];
    const entry: OutboxEntry = {
      userId,
      clientId: session.clientId,
      session,
      title,
      status: 'pending',
      errors: [],
      queuedAt: existing?.queuedAt ?? deps.now(),
      attempts: 0,
    };
    await commit({ ...data, entries: { ...data.entries, [session.clientId]: entry } });
  }

  /** Same version as the one that was sent? (An edit while uploading must not be dropped.) */
  function sameVersion(entry: OutboxEntry | undefined, sent: SyncSession | undefined): entry is OutboxEntry {
    return !!entry && !!sent && entry.session.clientUpdatedAt === sent.clientUpdatedAt;
  }

  function applyResult(batch: PendingBatch, result: SyncResult): OutboxData {
    const entries = { ...data.entries };
    const stale = [...data.stale];
    const outcomes = { ...data.outcomes };
    const at = deps.now();
    for (const r of result.results) {
      const sent = batch.sessions.find((s) => s.clientId === r.clientId);
      const entry = entries[r.clientId];
      outcomes[r.clientId] = {
        clientId: r.clientId,
        status: r.status,
        id: r.id,
        newRecords: result.newRecords.filter((n) => n.clientId === r.clientId),
        at,
      };
      if (!sameVersion(entry, sent)) continue;
      if (r.status === 'rejected') {
        entries[r.clientId] = { ...entry, status: 'failed', errors: r.errors, attempts: entry.attempts + 1 };
      } else {
        delete entries[r.clientId];
        if (r.status === 'stale') stale.push({ userId: batch.userId, clientId: r.clientId, title: entry.title });
      }
    }
    // Sessions the server did not mention stay pending for the next batch.
    const kept = Object.values(outcomes)
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, RESULTS_KEPT);
    return {
      ...data,
      entries,
      stale,
      outcomes: Object.fromEntries(kept.map((o) => [o.clientId, o])),
      batch: null,
      lastSyncedAt: at,
    };
  }

  function applyRejection(batch: PendingBatch, err: ApiError): OutboxData {
    const entries = { ...data.entries };
    const byIndex = new Map<number, { path: string; message: string }[]>();
    for (const e of err.problem?.errors ?? []) {
      const i = sessionIndexOf(e.path);
      if (i === null) continue;
      const path = e.path.replace(/^(body\.)?sessions\.\d+\.?/, '');
      byIndex.set(i, [...(byIndex.get(i) ?? []), { path, message: e.message }]);
    }
    batch.sessions.forEach((sent, i) => {
      const entry = entries[sent.clientId];
      if (!sameVersion(entry, sent)) return;
      const errors = byIndex.size ? byIndex.get(i) : [{ path: '', message: err.message }];
      if (errors) entries[sent.clientId] = { ...entry, status: 'failed', errors, attempts: entry.attempts + 1 };
    });
    return { ...data, entries, batch: null };
  }

  async function runFlush(userId: string) {
    await load();
    for (let n = 0; n < MAX_BATCHES_PER_FLUSH; n++) {
      let batch = data.batch && data.batch.userId === userId ? data.batch : null;
      if (!batch) {
        if (data.batch) return; // another user's batch is in flight; it resumes when they sign in
        const pending = userEntries(userId)
          .filter((e) => e.status === 'pending')
          .slice(0, BATCH_SIZE);
        if (!pending.length) {
          publish({ lastError: null });
          return;
        }
        batch = { userId, key: deps.newKey(), sessions: pending.map((e) => e.session), createdAt: deps.now() };
        // Persist the key with the batch before sending, so a crash mid-request replays the same key.
        await commit({ ...data, batch });
      }
      let result: SyncResult;
      try {
        result = await deps.send(batch.sessions, batch.key);
      } catch (err) {
        if (!(err instanceof ApiError) || keepRetrying(err)) {
          const status = err instanceof ApiError ? err.status : 0;
          publish({ lastError: { status, message: err instanceof Error ? err.message : String(err) } });
          return;
        }
        if (err.code === 'IDEMPOTENCY_KEY_REUSED') {
          // Our stored payload differs from what the key was first used with: start a fresh batch.
          await commit({ ...data, batch: null });
          continue;
        }
        await commit(applyRejection(batch, err), { lastError: { status: err.status, message: err.message } });
        continue;
      }
      await commit(applyResult(batch, result), { lastError: null });
      deps.onSynced?.(result);
    }
  }

  return {
    load,
    enqueue,
    /** Uploads this user's pending sessions. Concurrent calls share one run. */
    flush(userId: string): Promise<void> {
      if (flushing) return flushing;
      publish({ syncing: true });
      flushing = runFlush(userId).finally(() => {
        flushing = null;
        publish({ syncing: false });
      });
      return flushing;
    },
    /** Puts a failed session back in the queue. */
    async retry(clientId: string) {
      await load();
      const e = data.entries[clientId];
      if (!e) return;
      await commit({ ...data, entries: { ...data.entries, [clientId]: { ...e, status: 'pending', errors: [] } } });
    },
    /** Drops a queued session from this phone (it was never accepted by the server). */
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
    outcome: (clientId: string): SyncOutcome | null => data.outcomes[clientId] ?? null,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Outbox = ReturnType<typeof createOutbox>;

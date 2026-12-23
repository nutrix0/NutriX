import { data } from '@nutrix/api';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { api } from '@/api/client';
import { queryClient } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { storage } from '@/lib/storage';
import { ulid } from '@/lib/ulid';
import { createOutbox, type OutboxEntry } from './outbox';

const RETRY_EVERY_MS = 60_000;

/** The app-wide workout outbox (see outbox.ts for the protocol). */
export const outbox = createOutbox({
  storage,
  send: async (sessions, key) =>
    data(
      await api.POST('/v1/workout-sessions/sync', {
        params: { header: { 'Idempotency-Key': key } },
        body: { sessions },
      }),
    ),
  newKey: () => ulid(),
  now: () => new Date().toISOString(),
  onSynced: () => {
    for (const key of [
      ['workouts', 'today'],
      ['workouts', 'sessions'],
      ['workouts', 'records'],
      ['workouts', 'volume'],
      ['workouts', 'calendar'],
      ['exercise'],
    ]) {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  },
});

function useOutboxSnapshot() {
  return useSyncExternalStore(outbox.subscribe, outbox.getSnapshot, outbox.getSnapshot);
}

export interface SyncStatus {
  pending: number;
  failed: OutboxEntry[];
  entries: OutboxEntry[];
  syncing: boolean;
  /** Last upload attempt failed for a reason worth retrying (offline, server busy). */
  offline: boolean;
  stale: { clientId: string; title: string | null }[];
  lastSyncedAt: string | null;
  syncNow: () => Promise<void>;
  dismissStale: () => Promise<void>;
}

/** Pending/failed uploads for the signed-in user, for banners and the history list. */
export function useSyncStatus(): SyncStatus {
  const snap = useOutboxSnapshot();
  const { state } = useAuth();
  const userId = state.status === 'signedIn' ? state.user.id : '';
  const entries = Object.values(snap.entries)
    .filter((e) => e.userId === userId)
    .sort((a, b) => b.queuedAt.localeCompare(a.queuedAt));
  return {
    pending: entries.filter((e) => e.status === 'pending').length,
    failed: entries.filter((e) => e.status === 'failed'),
    entries,
    syncing: snap.syncing,
    offline:
      snap.lastError !== null &&
      (snap.lastError.status === 0 || snap.lastError.status === 429 || snap.lastError.status >= 500),
    stale: snap.stale.filter((s) => s.userId === userId),
    lastSyncedAt: snap.lastSyncedAt,
    syncNow: () => (userId ? outbox.flush(userId) : Promise.resolve()),
    dismissStale: () => (userId ? outbox.dismissStale(userId) : Promise.resolve()),
  };
}

/**
 * Keeps the outbox draining while signed in: on start, when the app comes to the foreground, and every
 * minute while anything is waiting. Mount once inside the signed-in area.
 */
export function useWorkoutSyncAgent(): void {
  const { state } = useAuth();
  const userId = state.status === 'signedIn' ? state.user.id : null;
  const snap = useOutboxSnapshot();
  const hasPending = userId
    ? Object.values(snap.entries).some((e) => e.userId === userId && e.status === 'pending')
    : false;

  useEffect(() => {
    if (!userId) return;
    void outbox.flush(userId);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void outbox.flush(userId);
    });
    return () => sub.remove();
  }, [userId]);

  useEffect(() => {
    if (!userId || !hasPending) return;
    const timer = setInterval(() => void outbox.flush(userId), RETRY_EVERY_MS);
    return () => clearInterval(timer);
  }, [userId, hasPending]);
}

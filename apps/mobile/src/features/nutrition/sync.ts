import { data } from '@nutrix/api';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { api } from '@/api/client';
import { queryClient } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { storage } from '@/lib/storage';
import { ulid } from '@/lib/ulid';
import { nutritionKeys } from './keys';
import { createNutritionOutbox, type QueuedEntry, type StaleNotice } from './outbox';

const RETRY_EVERY_MS = 60_000;

/** The app-wide nutrition outbox (see outbox.ts for the protocol). */
export const nutritionOutbox = createNutritionOutbox({
  storage,
  send: async (batch, key) =>
    data(
      await api.POST('/v1/nutrition/sync', {
        params: { header: { 'Idempotency-Key': key } },
        body: { foodEntries: batch.food, waterEntries: batch.water },
      }),
    ),
  newKey: () => ulid(),
  now: () => new Date().toISOString(),
  // Refetch the affected days before the entries leave the queue, so rows swap in place.
  onSynced: async (_result, batch) => {
    const dates = new Set([...batch.food, ...batch.water].map((e) => e.localDate).filter(Boolean) as string[]);
    await Promise.all(
      [...dates].map((d) => queryClient.refetchQueries({ queryKey: nutritionKeys.day(d) }).catch(() => undefined)),
    );
    void queryClient.invalidateQueries({ queryKey: nutritionKeys.recent });
    void queryClient.invalidateQueries({ queryKey: ['nutrition', 'history'] });
  },
});

function useOutboxSnapshot() {
  return useSyncExternalStore(nutritionOutbox.subscribe, nutritionOutbox.getSnapshot, nutritionOutbox.getSnapshot);
}

export function useUserId(): string | null {
  const { state } = useAuth();
  return state.status === 'signedIn' ? state.user.id : null;
}

export interface NutritionSyncStatus {
  /** Queued entries for this user (all dates). */
  entries: QueuedEntry[];
  pending: number;
  failed: QueuedEntry[];
  syncing: boolean;
  offline: boolean;
  stale: StaleNotice[];
  syncNow: () => Promise<void>;
  dismissStale: () => Promise<void>;
}

export function useNutritionSyncStatus(): NutritionSyncStatus {
  const snap = useOutboxSnapshot();
  const userId = useUserId() ?? '';
  const entries = Object.values(snap.entries).filter((e) => e.userId === userId);
  return {
    entries,
    pending: entries.filter((e) => e.status === 'pending').length,
    failed: entries.filter((e) => e.status === 'failed'),
    syncing: snap.syncing,
    offline:
      snap.lastError !== null &&
      (snap.lastError.status === 0 || snap.lastError.status === 429 || snap.lastError.status >= 500),
    stale: snap.stale.filter((s) => s.userId === userId),
    syncNow: () => (userId ? nutritionOutbox.flush(userId) : Promise.resolve()),
    dismissStale: () => (userId ? nutritionOutbox.dismissStale(userId) : Promise.resolve()),
  };
}

/**
 * Keeps the nutrition outbox draining while signed in: on start, on return to the foreground, and every minute
 * while anything is waiting. Mount once inside the signed-in area.
 */
export function useNutritionSyncAgent(): void {
  const userId = useUserId();
  const snap = useOutboxSnapshot();
  const hasPending = userId
    ? Object.values(snap.entries).some((e) => e.userId === userId && e.status === 'pending')
    : false;

  useEffect(() => {
    if (!userId) return;
    void nutritionOutbox.flush(userId);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void nutritionOutbox.flush(userId);
    });
    return () => sub.remove();
  }, [userId]);

  useEffect(() => {
    if (!userId || !hasPending) return;
    const timer = setInterval(() => void nutritionOutbox.flush(userId), RETRY_EVERY_MS);
    return () => clearInterval(timer);
  }, [userId, hasPending]);
}

import { data } from '@nutrix/api';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { api } from '@/api/client';
import { keys, queryClient } from '@/api/query';
import { useUserId } from '@/features/nutrition/sync';
import { storage } from '@/lib/storage';
import { ulid } from '@/lib/ulid';
import { progressKeys } from './keys';
import { createProgressOutbox, type QueuedProgress } from './outbox';

const RETRY_EVERY_MS = 60_000;

/** The app-wide progress outbox (see outbox.ts for the protocol). */
export const progressOutbox = createProgressOutbox({
  storage,
  send: async (batch, key) =>
    data(
      await api.POST('/v1/progress/sync', {
        params: { header: { 'Idempotency-Key': key } },
        body: batch,
      }),
    ),
  newKey: () => ulid(),
  now: () => new Date().toISOString(),
  onSynced: async (result) => {
    // Lists and the summary first (awaited) so rows swap in place; the rest can refresh in the background.
    await queryClient.refetchQueries({ queryKey: progressKeys.all, type: 'active' }).catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: progressKeys.dashboard });
    if (result.profileWeightKg !== null) {
      // A new latest weigh-in updates the profile weight, and targets are recomputed from it.
      void queryClient.invalidateQueries({ queryKey: keys.profile });
      void queryClient.invalidateQueries({ queryKey: ['health'] });
      void queryClient.invalidateQueries({ queryKey: ['targets'] });
    }
    if (result.newBadges.length) void queryClient.invalidateQueries({ queryKey: progressKeys.badges });
  },
});

function useSnapshot() {
  return useSyncExternalStore(progressOutbox.subscribe, progressOutbox.getSnapshot, progressOutbox.getSnapshot);
}

export interface ProgressSyncStatus {
  entries: QueuedProgress[];
  pending: number;
  failed: QueuedProgress[];
  syncing: boolean;
  offline: boolean;
  /** Badge codes earned by uploads, waiting to be celebrated. */
  celebrate: string[];
  syncNow: () => Promise<void>;
}

export function useProgressSyncStatus(): ProgressSyncStatus {
  const snap = useSnapshot();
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
    celebrate: snap.celebrate.find((c) => c.userId === userId)?.codes ?? [],
    syncNow: () => (userId ? progressOutbox.flush(userId) : Promise.resolve()),
  };
}

/** Keeps the progress outbox draining while signed in (start, foreground, every minute while pending). */
export function useProgressSyncAgent(): void {
  const userId = useUserId();
  const snap = useSnapshot();
  const hasPending = userId
    ? Object.values(snap.entries).some((e) => e.userId === userId && e.status === 'pending')
    : false;

  useEffect(() => {
    if (!userId) return;
    void progressOutbox.flush(userId);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void progressOutbox.flush(userId);
    });
    return () => sub.remove();
  }, [userId]);

  useEffect(() => {
    if (!userId || !hasPending) return;
    const timer = setInterval(() => void progressOutbox.flush(userId), RETRY_EVERY_MS);
    return () => clearInterval(timer);
  }, [userId, hasPending]);
}

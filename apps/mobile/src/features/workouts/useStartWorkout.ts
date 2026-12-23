import { router } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { activeSession } from './activeSession';
import { confirm } from './confirm';
import type { TodayDay } from './types';

/** Starts a workout (planned day or empty), asking first if another one is still in progress. */
export function useStartWorkout() {
  const { t } = useTranslation('workouts');
  const { state } = useAuth();
  const userId = state.status === 'signedIn' ? state.user.id : null;

  return useCallback(
    async (planId: string | null, day: TodayDay | null) => {
      if (!userId) return;
      await activeSession.load(userId);
      const current = activeSession.get();
      if (current) {
        const startNew = await confirm({
          title: t('session.resumeTitle'),
          body: t('session.resumeBody', {
            title: current.title ?? t('session.emptyTitle'),
            time: new Date(current.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
          }),
          confirmLabel: t('session.startNew'),
          cancelLabel: t('session.resume'),
          destructive: true,
        });
        if (!startNew) {
          router.push('/workout/session');
          return;
        }
      }
      activeSession.start(userId, planId, day);
      router.push('/workout/session');
    },
    [t, userId],
  );
}

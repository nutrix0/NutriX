import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Notice, Text } from '@/components/ui';
import { tap } from '@/features/workouts/haptics';
import { daysLeft, deletionDate, deletionNotice, useCancelDeletion } from '../deletion';

/** Welcome screen, right after requesting deletion: when it happens, and how to cancel. Shown once. */
export function DeletionRequestedNotice() {
  const { t, i18n } = useTranslation('profile');
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void deletionNotice.read().then((v) => {
      if (alive) setScheduledFor(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!scheduledFor) return null;
  return (
    <Notice tone="success" title={t('deletion.scheduledTitle')}>
      <Text variant="caption">{t('deletion.scheduledBody', { date: deletionDate(scheduledFor, i18n.language) })}</Text>
      <Button
        title={t('deletion.signOutNow')}
        size="sm"
        variant="secondary"
        onPress={() => {
          setScheduledFor(null);
          void deletionNotice.clear();
        }}
      />
    </Notice>
  );
}

/**
 * Signed in during the 30-day grace period: a banner on Today and Profile with "Cancel deletion". Reads
 * `deletionScheduledFor` from the account, so it appears on every device the user signs in on.
 */
export function DeletionBanner() {
  const { t, i18n } = useTranslation('profile');
  const { state, reloadMe } = useAuth();
  const cancel = useCancelDeletion();
  const scheduledFor = state.status === 'signedIn' ? state.user.deletionScheduledFor : null;
  if (!scheduledFor) return null;
  const count = daysLeft(scheduledFor);
  return (
    <Notice tone="danger" title={t('deletion.bannerTitle')} announce={false}>
      <Text variant="caption">
        {t('deletion.bannerBody', { date: deletionDate(scheduledFor, i18n.language), count })}
      </Text>
      {cancel.isError ? <Notice tone="danger">{t('deletion.tooLate')}</Notice> : null}
      <Button
        title={t('deletion.cancel')}
        size="sm"
        variant="secondary"
        loading={cancel.isPending}
        onPress={() =>
          cancel.mutate(undefined, {
            onSuccess: async () => {
              tap('success', t('deletion.cancelled'));
              void deletionNotice.clear();
              await reloadMe();
            },
          })
        }
      />
    </Notice>
  );
}

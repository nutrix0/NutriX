import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Notice, Text } from '@/components/ui';
import { outbox, useSyncStatus } from '../sync';

/** Upload status for logged workouts: pending/offline, failures with the server's reasons, stale notices. */
export function SyncBanner({ showFailures = true }: { showFailures?: boolean }) {
  const { t } = useTranslation(['workouts', 'common']);
  const status = useSyncStatus();
  const items: React.ReactNode[] = [];

  if (status.pending > 0) {
    items.push(
      <Notice
        key="pending"
        tone={status.offline ? 'warning' : 'info'}
        title={status.syncing ? t('sync.syncing') : t('sync.pending', { count: status.pending })}
      >
        <View style={{ gap: 8 }}>
          {status.offline ? <Text variant="caption">{t('sync.offline')}</Text> : null}
          <Button
            title={t('sync.retry')}
            size="sm"
            variant="secondary"
            loading={status.syncing}
            onPress={() => void status.syncNow()}
          />
        </View>
      </Notice>,
    );
  }

  if (showFailures) {
    for (const f of status.failed) {
      items.push(
        <Notice
          key={`f-${f.clientId}`}
          tone="danger"
          title={`${t('sync.failedTitle')}: ${f.title ?? t('progress.freeWorkout')}`}
        >
          <View style={{ gap: 6 }}>
            <Text variant="caption">{t('sync.failedBody')}</Text>
            {f.errors.map((e, i) => (
              <Text key={i} variant="caption">
                • {e.path ? `${e.path}: ` : ''}
                {e.message}
              </Text>
            ))}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={t('sync.retryOne')}
                size="sm"
                variant="secondary"
                onPress={() => void outbox.retry(f.clientId).then(() => status.syncNow())}
              />
              <Button
                title={t('sync.discardOne')}
                size="sm"
                variant="ghost"
                onPress={() => void outbox.discard(f.clientId)}
              />
            </View>
          </View>
        </Notice>,
      );
    }
  }

  if (status.stale.length) {
    items.push(
      <Notice key="stale" tone="info">
        <View style={{ gap: 6 }}>
          {status.stale.map((s) => (
            <Text key={s.clientId} variant="caption">
              {s.title ? t('sync.stale', { title: s.title }) : t('sync.staleUntitled')}
            </Text>
          ))}
          <Button title={t('sync.dismiss')} size="sm" variant="ghost" onPress={() => void status.dismissStale()} />
        </View>
      </Notice>,
    );
  }

  if (!items.length) return null;
  return <View style={{ gap: 8 }}>{items}</View>;
}

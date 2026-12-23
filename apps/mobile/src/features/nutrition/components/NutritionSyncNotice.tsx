import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Notice, Text } from '@/components/ui';
import { nutritionOutbox, useNutritionSyncStatus } from '../sync';

/** Pending/offline uploads, failed entries with the server's reasons, and "another device's edit won" notices. */
export function NutritionSyncNotice() {
  const { t } = useTranslation('nutrition');
  const s = useNutritionSyncStatus();
  return (
    <>
      {s.pending > 0 ? (
        <Notice
          tone={s.offline ? 'warning' : 'info'}
          title={s.syncing ? t('sync.syncing') : t('sync.pending', { count: s.pending })}
        >
          <View style={{ gap: 8 }}>
            {s.offline ? <Text variant="caption">{t('sync.offline')}</Text> : null}
            <Button
              title={t('sync.retry')}
              size="sm"
              variant="secondary"
              loading={s.syncing}
              onPress={() => void s.syncNow()}
            />
          </View>
        </Notice>
      ) : null}
      {s.failed.map((f) => (
        <Notice
          key={f.clientId}
          tone="danger"
          title={t('sync.failedTitle', { name: f.type === 'food' ? (f.preview.name ?? '') : t('water.title') })}
        >
          <View style={{ gap: 6 }}>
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
                onPress={() => void nutritionOutbox.retry(f.clientId).then(() => s.syncNow())}
              />
              <Button
                title={t('sync.discardOne')}
                size="sm"
                variant="ghost"
                onPress={() => void nutritionOutbox.discard(f.clientId)}
              />
            </View>
          </View>
        </Notice>
      ))}
      {s.stale.length ? (
        <Notice tone="info" title={t('sync.staleTitle')}>
          <View style={{ gap: 6 }}>
            <Text variant="caption">{t('sync.staleBody', { count: s.stale.length })}</Text>
            <Button title={t('sync.dismiss')} size="sm" variant="ghost" onPress={() => void s.dismissStale()} />
          </View>
        </Notice>
      ) : null}
    </>
  );
}

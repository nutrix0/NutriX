import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Notice } from '@/components/ui';
import type { ProgressKind } from '../outbox';
import { progressOutbox, useProgressSyncStatus } from '../sync';

/** Pending/offline/failed state of queued progress entries of one kind. */
export function SyncNotice({ kind }: { kind: ProgressKind }) {
  const { t } = useTranslation('progress');
  const sync = useProgressSyncStatus();
  const mine = sync.entries.filter((e) => e.kind === kind);
  const failed = mine.filter((e) => e.status === 'failed');
  const pending = mine.length - failed.length;
  return (
    <>
      {pending > 0 ? (
        <Notice tone={sync.offline ? 'warning' : 'info'}>
          {sync.offline ? t('sync.offline') : t('sync.pending', { count: pending })}
        </Notice>
      ) : null}
      {failed.map((e) => (
        <Notice
          key={e.key}
          tone="danger"
          title={t('sync.failed', { message: e.errors.map((x) => x.message).join('; ') || '—' })}
        >
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Button
              size="sm"
              variant="secondary"
              title={t('sync.retry')}
              onPress={() => void progressOutbox.retry(e.key).then(sync.syncNow)}
            />
            <Button
              size="sm"
              variant="ghost"
              title={t('sync.discard')}
              onPress={() => void progressOutbox.discard(e.key)}
            />
          </View>
        </Notice>
      ))}
    </>
  );
}

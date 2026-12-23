import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Notice, Screen, Text } from '@/components/ui';
import { recordValue } from '@/features/workouts/labels';
import { outbox, useSyncStatus } from '@/features/workouts/sync';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flex: 1, alignItems: 'center' }}>
      <Text variant="title" heading={false}>
        {value}
      </Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </Card>
  );
}

export default function SummaryScreen() {
  const { t } = useTranslation(['workouts', 'common']);
  const p = useLocalSearchParams<{
    clientId?: string;
    sets?: string;
    volume?: string;
    minutes?: string;
    title?: string;
  }>();
  const clientId = p.clientId ?? '';
  const sync = useSyncStatus();
  useSyncExternalStore(outbox.subscribe, outbox.getSnapshot, outbox.getSnapshot);
  const outcome = clientId ? outbox.outcome(clientId) : null;
  const entry = sync.entries.find((e) => e.clientId === clientId);

  let status: React.ReactNode = null;
  if (entry?.status === 'failed') status = <Notice tone="danger">{t('summary.rejected')}</Notice>;
  else if (entry)
    status = (
      <Notice tone={sync.offline ? 'warning' : 'info'}>
        {sync.syncing ? t('summary.syncing') : t('summary.savedOffline')}
      </Notice>
    );
  else if (outcome?.status === 'stale') status = <Notice tone="info">{t('summary.stale')}</Notice>;
  else if (outcome?.status === 'rejected') status = <Notice tone="danger">{t('summary.rejected')}</Notice>;
  else if (outcome) status = <Notice tone="success">{t('summary.synced')}</Notice>;

  const records = outcome?.newRecords ?? [];
  return (
    <Screen footer={<Button title={t('summary.done')} onPress={() => router.replace('/')} />}>
      <Stack.Screen options={{ title: t('summary.title'), headerBackVisible: false, gestureEnabled: false }} />
      <Text variant="display">{t('summary.title')}</Text>
      {p.title ? <Text color="textMuted">{p.title}</Text> : null}
      <View style={styles.row}>
        <Stat label={t('summary.sets')} value={p.sets ?? '0'} />
        <Stat label={t('summary.volume')} value={`${p.volume ?? '0'} ${t('common.kg')}`} />
        <Stat label={t('summary.duration')} value={`${p.minutes ?? '0'} ${t('common:units.min')}`} />
      </View>
      {status}
      {records.length ? (
        <Card tone="primary">
          <Text variant="heading">🏆 {t('summary.records')}</Text>
          {records.map((r) => (
            <Text key={`${r.exerciseId}-${r.type}`}>
              {r.exerciseName}: {t(`records.${r.type}`)} · {recordValue(t, r)}
            </Text>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 8 } });

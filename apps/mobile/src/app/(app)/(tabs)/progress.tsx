import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, ErrorState, Loading, ProgressBar, Screen, Text } from '@/components/ui';
import { SyncBanner } from '@/features/workouts/components/SyncBanner';
import { dateLabel, recordValue } from '@/features/workouts/labels';
import { useRecords, useSessionList, useVolume } from '@/features/workouts/queries';
import { useTheme } from '@/theme/ThemeProvider';

function VolumeCard() {
  const { t } = useTranslation('workouts');
  const { colors } = useTheme();
  const volume = useVolume(4);
  if (volume.isPending) return <Loading />;
  if (volume.isError) return <ErrorState error={volume.error} onRetry={() => void volume.refetch()} />;
  const week = volume.data.weeks[volume.data.weeks.length - 1];
  const target = volume.data.target;
  const rows = Object.entries(week?.muscleSets ?? {})
    .filter(([m, v]) => v > 0 && m !== 'cardio')
    .sort((a, b) => b[1] - a[1]);
  return (
    <Card>
      <Text variant="heading">{t('progress.volume')}</Text>
      <Text variant="caption" color="textMuted">
        {target ? t('progress.volumeHint', { min: target.min, max: target.max }) : t('progress.volumeNoTarget')}
      </Text>
      {rows.length === 0 ? (
        <Text color="textMuted">{t('progress.noVolume')}</Text>
      ) : (
        rows.map(([muscle, sets]) => {
          const within = target ? sets >= target.min && sets <= target.max : true;
          const label = `${t(`muscles.${muscle}`)}: ${sets}`;
          return (
            <View key={muscle} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="label">{t(`muscles.${muscle}`)}</Text>
                <Text variant="caption" style={{ color: within ? colors.primary : colors.warning }}>
                  {sets}
                  {target ? ` / ${target.min}–${target.max}` : ''}
                </Text>
              </View>
              <ProgressBar value={target ? sets / target.max : 1} label={label} tone={within ? 'primary' : 'accent'} />
            </View>
          );
        })
      )}
      {volume.data.weeks.length > 1 ? (
        <Text variant="caption" color="textMuted">
          {volume.data.weeks
            .map(
              (w) => `${w.weekStart.slice(8)}/${w.weekStart.slice(5, 7)}: ${t('common.sets', { count: w.setCount })}`,
            )
            .join(' · ')}
        </Text>
      ) : null}
    </Card>
  );
}

function RecordsCard() {
  const { t, i18n } = useTranslation('workouts');
  const records = useRecords();
  if (records.isPending) return <Loading />;
  if (records.isError) return <ErrorState error={records.error} onRetry={() => void records.refetch()} />;
  return (
    <Card>
      <Text variant="heading">{t('progress.records')}</Text>
      {records.data.items.length === 0 ? (
        <Text color="textMuted">{t('progress.noRecords')}</Text>
      ) : (
        records.data.items.map((item) => (
          <View key={item.exercise.id} style={{ gap: 2, paddingVertical: 6 }}>
            <Text
              variant="label"
              color="primary"
              accessibilityRole="link"
              onPress={() =>
                router.push({ pathname: '/workout/exercise/[idOrSlug]', params: { idOrSlug: item.exercise.slug } })
              }
            >
              {item.exercise.name}
            </Text>
            {item.records.map((r) => (
              <Text key={r.type} variant="caption">
                {t(`records.${r.type}`)}: {recordValue(t, r)} · {dateLabel(r.achievedAt.slice(0, 10), i18n.language)}
              </Text>
            ))}
          </View>
        ))
      )}
    </Card>
  );
}

function HistoryList() {
  const { t, i18n } = useTranslation('workouts');
  const list = useSessionList();
  if (list.isPending) return <Loading />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  const items = list.data.pages.flatMap((p) => p.items);
  return (
    <View style={{ gap: 8 }}>
      <Text variant="heading">{t('progress.history')}</Text>
      {items.length === 0 ? <Text color="textMuted">{t('progress.noHistory')}</Text> : null}
      {items.map((s) => (
        <Card key={s.id} onPress={() => router.push({ pathname: '/workout/history/[id]', params: { id: s.id } })}>
          <Text variant="label">
            {dateLabel(s.localDate, i18n.language)} ·{' '}
            {s.dayIndex !== null ? t('progress.dayWorkout', { n: s.dayIndex + 1 }) : t('progress.freeWorkout')}
          </Text>
          <Text variant="caption" color="textMuted">
            {t('progress.sessionSummary', { sets: s.totals.setCount, minutes: s.totals.durationMin })}
            {s.totals.volumeKg ? ` · ${t('progress.volumeKg', { kg: s.totals.volumeKg })}` : ''}
          </Text>
        </Card>
      ))}
      {list.hasNextPage ? (
        <Button
          title={t('progress.loadMore')}
          variant="secondary"
          loading={list.isFetchingNextPage}
          onPress={() => void list.fetchNextPage()}
        />
      ) : null}
    </View>
  );
}

export default function ProgressScreen() {
  const records = useRecords();
  const volume = useVolume(4);
  const sessions = useSessionList();
  const refreshing = records.isRefetching || volume.isRefetching || sessions.isRefetching;
  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        void records.refetch();
        void volume.refetch();
        void sessions.refetch();
      }}
    >
      <SyncBanner />
      <VolumeCard />
      <RecordsCard />
      <HistoryList />
    </Screen>
  );
}

import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, ErrorState, Loading, Screen, Text } from '@/components/ui';
import { SyncBanner } from '@/features/workouts/components/SyncBanner';
import { dateLabel, recordValue } from '@/features/workouts/labels';
import { useRecords, useSessionList } from '@/features/workouts/queries';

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

/** Workout records and every logged session (moved here from the old Progress tab). */
export default function WorkoutHistoryScreen() {
  const { t } = useTranslation('progress');
  const records = useRecords();
  const sessions = useSessionList();
  return (
    <Screen
      refreshing={records.isRefetching || sessions.isRefetching}
      onRefresh={() => {
        void records.refetch();
        void sessions.refetch();
      }}
    >
      <Stack.Screen options={{ title: t('workoutHistory.title') }} />
      <SyncBanner />
      <RecordsCard />
      <HistoryList />
    </Screen>
  );
}

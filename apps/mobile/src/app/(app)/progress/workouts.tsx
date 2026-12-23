import { router, Stack } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { Button, Card, ErrorState, Loading, Screen, Text } from '@/components/ui';
import { SyncBanner } from '@/features/workouts/components/SyncBanner';
import { dateLabel, recordValue } from '@/features/workouts/labels';
import { useRecords, useSessionList } from '@/features/workouts/queries';
import { useTheme } from '@/theme/ThemeProvider';
import { localDate } from '@/lib/dates';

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
                {t(`records.${r.type}`)}: {recordValue(t, r)} ·{' '}
                {dateLabel(localDate(new Date(r.achievedAt)), i18n.language)}
              </Text>
            ))}
          </View>
        ))
      )}
    </Card>
  );
}

type Session = NonNullable<ReturnType<typeof useSessionList>['data']>['pages'][number]['items'][number];

/** One logged session (memoized: the list grows a page at a time). */
const SessionRow = memo(function SessionRow({ s }: { s: Session }) {
  const { t, i18n } = useTranslation('workouts');
  return (
    <Card onPress={() => router.push({ pathname: '/workout/history/[id]', params: { id: s.id } })}>
      <Text variant="label">
        {dateLabel(s.localDate, i18n.language)} ·{' '}
        {s.dayIndex !== null ? t('progress.dayWorkout', { n: s.dayIndex + 1 }) : t('progress.freeWorkout')}
      </Text>
      <Text variant="caption" color="textMuted">
        {t('progress.sessionSummary', { sets: s.totals.setCount, minutes: s.totals.durationMin })}
        {s.totals.volumeKg ? ` · ${t('progress.volumeKg', { kg: s.totals.volumeKg })}` : ''}
      </Text>
    </Card>
  );
});

/**
 * Workout records and every logged session (moved here from the old Progress tab). Sessions are a virtualized
 * list that loads the next page as its end comes into view; records sit in the list header.
 */
export default function WorkoutHistoryScreen() {
  const { t } = useTranslation(['progress', 'workouts']);
  const { spacing } = useTheme();
  const records = useRecords();
  const sessions = useSessionList();
  const items = sessions.data?.pages.flatMap((p) => p.items) ?? [];
  const loadMore = () => {
    if (sessions.hasNextPage && !sessions.isFetchingNextPage) void sessions.fetchNextPage();
  };
  return (
    <Screen scroll={false} padded={false}>
      <Stack.Screen options={{ title: t('progress:workoutHistory.title') }} />
      <FlatList
        data={items}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <SessionRow s={item} />}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, flexGrow: 1 }}
        refreshing={records.isRefetching || sessions.isRefetching}
        onRefresh={() => {
          void records.refetch();
          void sessions.refetch();
        }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        initialNumToRender={10}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          <View style={{ gap: spacing.lg, marginBottom: spacing.sm }}>
            <SyncBanner />
            <RecordsCard />
            <Text variant="heading">{t('workouts:progress.history')}</Text>
          </View>
        }
        ListEmptyComponent={
          sessions.isPending ? (
            <Loading />
          ) : sessions.isError ? (
            <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
          ) : (
            <Text color="textMuted">{t('workouts:progress.noHistory')}</Text>
          )
        }
        ListFooterComponent={
          sessions.hasNextPage ? (
            <Button
              title={t('workouts:progress.loadMore')}
              variant="secondary"
              loading={sessions.isFetchingNextPage}
              onPress={loadMore}
            />
          ) : undefined
        }
      />
    </Screen>
  );
}

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { confirm } from '@/features/workouts/confirm';
import { dateLabel, timeOfDay } from '@/features/workouts/labels';
import { useDeleteSession, useSession } from '@/features/workouts/queries';

/** A logged workout with every set, and delete. */
export default function SessionDetailScreen() {
  const { t, i18n } = useTranslation(['workouts', 'common']);
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession(id);
  const remove = useDeleteSession();

  if (session.isPending) return <Loading />;
  if (session.isError) return <ErrorState error={session.error} onRetry={() => void session.refetch()} />;
  const s = session.data;
  const title = s.dayIndex !== null ? t('progress.dayWorkout', { n: s.dayIndex + 1 }) : t('progress.freeWorkout');

  const onDelete = async () => {
    const ok = await confirm({
      title: t('history.deleteTitle'),
      body: t('history.deleteBody'),
      confirmLabel: t('common:actions.delete'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (ok) remove.mutate(s.id, { onSuccess: () => router.back() });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: dateLabel(s.localDate, i18n.language) }} />
      <View style={{ gap: 4 }}>
        <Text variant="title">{title}</Text>
        <Text color="textMuted">
          {dateLabel(s.localDate, i18n.language)} ·{' '}
          {t('history.started', { time: timeOfDay(s.startedAt, i18n.language) })}
        </Text>
        <Text>
          {t('progress.sessionSummary', { sets: s.totals.setCount, minutes: s.totals.durationMin })}
          {s.totals.volumeKg ? ` · ${t('progress.volumeKg', { kg: s.totals.volumeKg })}` : ''}
        </Text>
        {s.perceivedEffort ? <Text variant="caption">{t('history.effort', { n: s.perceivedEffort })}</Text> : null}
      </View>
      {s.exercises.map((ex, i) => (
        <Card key={`${ex.exerciseId}-${i}`}>
          <Text
            variant="heading"
            accessibilityRole={ex.exercise ? 'link' : undefined}
            onPress={
              ex.exercise
                ? () =>
                    router.push({ pathname: '/workout/exercise/[idOrSlug]', params: { idOrSlug: ex.exercise!.slug } })
                : undefined
            }
          >
            {ex.exercise?.name ?? t('common.unknownExercise')}
          </Text>
          {ex.sets.map((set, j) => (
            <Text key={set.clientSetId} variant="caption">
              {t('session.set', { n: j + 1 })}
              {set.setType !== 'working' ? ` (${t(`setType.${set.setType}`)})` : ''}:{' '}
              {[
                set.weightKg !== null ? `${set.weightKg} ${t('common.kg')}` : null,
                set.reps !== null ? `${set.reps} ${t('common:units.reps')}` : null,
                set.durationSec !== null ? `${set.durationSec} ${t('common:units.sec')}` : null,
                set.distanceM !== null ? `${set.distanceM} m` : null,
                set.rpe !== null ? t('common.rpe', { rpe: set.rpe }) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ))}
          {ex.notes ? (
            <Text variant="caption" color="textMuted">
              {ex.notes}
            </Text>
          ) : null}
        </Card>
      ))}
      {s.notes ? (
        <Card tone="soft">
          <Text variant="label">{t('history.notes')}</Text>
          <Text>{s.notes}</Text>
        </Card>
      ) : null}
      {remove.error ? <Notice tone="danger">{errorMessage(remove.error, t)}</Notice> : null}
      <Button title={t('history.delete')} variant="danger" loading={remove.isPending} onPress={() => void onDelete()} />
    </Screen>
  );
}

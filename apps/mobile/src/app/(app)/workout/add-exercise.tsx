import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card, EmptyState, ErrorState, Loading, Screen, Text, TextField } from '@/components/ui';
import { activeSession } from '@/features/workouts/activeSession';
import { musclesText, reasonText } from '@/features/workouts/labels';
import { useExerciseSearch } from '@/features/workouts/queries';
import type { ExclusionReason } from '@/features/workouts/types';
import { ulid } from '@/lib/ulid';

/** Search the library and add an exercise to the session (or replace one when `replaceKey` is set). */
export default function AddExerciseScreen() {
  const { t } = useTranslation(['workouts', 'common']);
  const { replaceKey } = useLocalSearchParams<{ replaceKey?: string }>();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebounced(q), 300);
    return () => clearTimeout(id);
  }, [q]);
  const search = useExerciseSearch(debounced);

  const choose = (ex: {
    id: string;
    name: string;
    slug: string;
    trackingType: 'weight_reps' | 'reps' | 'time' | 'distance_time';
  }) => {
    const exercise = { exerciseId: ex.id, name: ex.name, slug: ex.slug, trackingType: ex.trackingType };
    const at = new Date().toISOString();
    if (replaceKey) activeSession.dispatch({ type: 'replace_exercise', key: replaceKey, exercise, at });
    else
      activeSession.dispatch({
        type: 'add_exercise',
        key: ulid(),
        exercise,
        clientSetIds: [ulid(), ulid(), ulid()],
        at,
      });
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: replaceKey ? t('swap.title') : t('add.title') }} />
      <TextField
        label={t('add.search')}
        helper={t('add.searchHint')}
        value={q}
        onChangeText={setQ}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
      />
      {search.isPending ? (
        <Loading />
      ) : search.isError ? (
        <ErrorState error={search.error} onRetry={() => void search.refetch()} />
      ) : search.data.items.length ? (
        <View style={{ gap: 8 }}>
          {search.data.items.map((ex) => {
            const unsafe = ex.safeForUser === false;
            return (
              <Card
                key={ex.id}
                onPress={unsafe ? undefined : () => choose(ex)}
                accessibilityLabel={`${ex.name}${unsafe ? `. ${t('add.unsafe')}` : ''}`}
                style={unsafe ? { opacity: 0.6 } : undefined}
              >
                <Text variant="label">{ex.name}</Text>
                <Text variant="caption" color="textMuted">
                  {musclesText(t, ex.primaryMuscles)}
                </Text>
                {unsafe ? (
                  <Text variant="caption" color="danger">
                    {t('add.unsafe')}: {(ex.reasons ?? []).map((r) => reasonText(t, r as ExclusionReason)).join(' ')}
                  </Text>
                ) : null}
              </Card>
            );
          })}
        </View>
      ) : (
        <EmptyState title={t('add.none')} />
      )}
    </Screen>
  );
}

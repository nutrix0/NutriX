import { ApiError } from '@nutrix/api';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, Chips, EmptyState, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { activeSession } from '@/features/workouts/activeSession';
import { musclesText } from '@/features/workouts/labels';
import { useAlternatives, usePlan, useSwapInPlan } from '@/features/workouts/queries';
import type { ExerciseSummary } from '@/features/workouts/types';

/**
 * Swap a plan item for a safe alternative. From the workout player (`sessionKey` set) it changes today's
 * session, and optionally the plan too; from the plan it changes the plan.
 */
export default function SwapScreen() {
  const { t } = useTranslation(['workouts', 'common']);
  const { planId, itemId, sessionKey } = useLocalSearchParams<{
    planId: string;
    itemId: string;
    sessionKey?: string;
  }>();
  const alternatives = useAlternatives(planId, itemId);
  const plan = usePlan(planId);
  const swap = useSwapInPlan();
  const [alsoPlan, setAlsoPlan] = useState<'yes' | 'no'>(sessionKey ? 'no' : 'yes');
  const [conflict, setConflict] = useState(false);
  const fromSession = !!sessionKey;

  const pick = async (ex: ExerciseSummary) => {
    setConflict(false);
    if (alsoPlan === 'yes') {
      try {
        await swap.mutateAsync({ planId, itemId, exerciseId: ex.id, etag: plan.data?.etag });
      } catch (err) {
        if (err instanceof ApiError && err.status === 412) {
          setConflict(true);
          void plan.refetch();
        }
        return;
      }
    }
    if (fromSession && sessionKey) {
      activeSession.dispatch({
        type: 'replace_exercise',
        key: sessionKey,
        exercise: { exerciseId: ex.id, name: ex.name, slug: ex.slug, trackingType: ex.trackingType },
        at: new Date().toISOString(),
      });
    }
    router.back();
  };

  if (alternatives.isPending) return <Loading />;
  if (alternatives.isError) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('swap.title') }} />
        <ErrorState error={alternatives.error} onRetry={() => void alternatives.refetch()} />
        {fromSession ? (
          <Button
            title={t('add.title')}
            variant="secondary"
            onPress={() => router.replace({ pathname: '/workout/add-exercise', params: { replaceKey: sessionKey } })}
          />
        ) : null}
      </Screen>
    );
  }

  const { current, alternatives: options } = alternatives.data;
  return (
    <Screen>
      <Stack.Screen options={{ title: t('swap.title') }} />
      <Card tone="soft">
        <Text variant="caption" color="textMuted">
          {t('swap.current')}
        </Text>
        <Text variant="heading">{current.name}</Text>
        <Text variant="caption" color="textMuted">
          {musclesText(t, current.primaryMuscles)}
        </Text>
      </Card>
      {fromSession ? (
        <Chips
          label={t('swap.alsoPlan')}
          value={alsoPlan}
          onChange={setAlsoPlan}
          options={[
            { value: 'no', label: t('swap.no') },
            { value: 'yes', label: t('swap.yes') },
          ]}
        />
      ) : null}
      {conflict ? <Notice tone="warning">{t('swap.conflict')}</Notice> : null}
      {swap.error && !conflict ? <Notice tone="danger">{errorMessage(swap.error, t)}</Notice> : null}
      <Text variant="heading">{t('swap.choose')}</Text>
      {options.length ? (
        <View style={{ gap: 8 }}>
          {options.map((ex) => (
            <Card
              key={ex.id}
              onPress={() => void pick(ex)}
              accessibilityLabel={`${ex.name}. ${musclesText(t, ex.primaryMuscles)}`}
            >
              <Text variant="label">{ex.name}</Text>
              <Text variant="caption" color="textMuted">
                {musclesText(t, ex.primaryMuscles)} · {t('exercise.difficulty', { n: ex.difficulty })}
              </Text>
            </Card>
          ))}
        </View>
      ) : (
        <EmptyState title={t('swap.none')} />
      )}
      {swap.isPending ? <Loading /> : null}
    </Screen>
  );
}

import { ApiError } from '@nutrix/api';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { IssueList } from '@/features/workouts/components/IssueList';
import { confirm } from '@/features/workouts/confirm';
import { musclesText } from '@/features/workouts/labels';
import { useActivatePlan, useDeletePlan, usePlan } from '@/features/workouts/queries';

/** Any plan (active, draft or archived): days, validation, activate/delete. */
export default function PlanDetailScreen() {
  const { t } = useTranslation(['workouts', 'common']);
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = usePlan(id);
  const activate = useActivatePlan();
  const remove = useDeletePlan();

  if (plan.isPending) return <Loading />;
  if (plan.isError) return <ErrorState error={plan.error} onRetry={() => void plan.refetch()} />;
  const p = plan.data;
  const weekdays = t('common:weekdays', { returnObjects: true }) as string[];

  const onActivate = async () => {
    const ok = await confirm({
      title: t('plan.activateTitle'),
      body: t('plan.activateBody'),
      confirmLabel: t('plan.activate'),
      cancelLabel: t('common:actions.cancel'),
    });
    if (ok) activate.mutate(p.id, { onSuccess: () => router.back() });
  };
  const onDelete = async () => {
    const ok = await confirm({
      title: t('plan.deleteTitle'),
      body: t('plan.deleteBody'),
      confirmLabel: t('common:actions.delete'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (ok) remove.mutate(p.id, { onSuccess: () => router.back() });
  };
  const failure = activate.error ?? remove.error;

  return (
    <Screen>
      <Stack.Screen options={{ title: p.name }} />
      <View style={{ gap: 4 }}>
        <Text variant="title">{p.name}</Text>
        <Text color="textMuted">
          {t(`planStatus.${p.status}`)} · {t(`split.${p.split}`)} · {t(`source.${p.source}`)}
        </Text>
        <Text variant="caption" color="textMuted">
          {t('plan.schedule')}: {p.schedule.map((s) => weekdays[s.weekday]).join(', ')}
        </Text>
      </View>
      <IssueList plan={p} />
      {failure ? (
        <Notice tone="danger">
          {failure instanceof ApiError && failure.code === 'PLAN_INVALID'
            ? t('plan.errorsBody')
            : errorMessage(failure, t)}
        </Notice>
      ) : null}
      {p.days.map((d) => (
        <Card
          key={d.dayIndex}
          onPress={() =>
            router.push({ pathname: '/workout/day', params: { planId: p.id, dayIndex: String(d.dayIndex) } })
          }
          accessibilityLabel={`${d.title}. ${t('common.exercises', { count: d.items.length })}`}
        >
          <Text variant="heading">{d.title}</Text>
          <Text variant="caption" color="textMuted">
            {t(`focus.${d.focus}`)} · {t('common.exercises', { count: d.items.length })} ·{' '}
            {t('common.minutes', { count: d.estimatedMinutes })}
          </Text>
          <Text variant="caption">{musclesText(t, d.focusMuscles.slice(0, 5))}</Text>
        </Card>
      ))}
      {p.status !== 'active' ? (
        <View style={{ gap: 8 }}>
          <Button title={t('plan.activate')} loading={activate.isPending} onPress={() => void onActivate()} />
          <Button
            title={t('plan.delete')}
            variant="danger"
            loading={remove.isPending}
            onPress={() => void onDelete()}
          />
        </View>
      ) : null}
    </Screen>
  );
}

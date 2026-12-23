import { ApiError } from '@nutrix/api';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, EmptyState, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { GenerateWithAi } from '@/features/ai/GenerateWithAi';
import { IssueList } from '@/features/workouts/components/IssueList';
import { SyncBanner } from '@/features/workouts/components/SyncBanner';
import { confirm } from '@/features/workouts/confirm';
import { musclesText } from '@/features/workouts/labels';
import { planWeek } from '@/features/workouts/offlineToday';
import { useActivePlan, usePlanList, useRebuildPlan } from '@/features/workouts/queries';
import { useStartWorkout } from '@/features/workouts/useStartWorkout';
import { localDate } from '@/lib/dates';

export default function WorkoutsScreen() {
  const { t } = useTranslation(['workouts', 'common', 'home']);
  const active = useActivePlan();
  const plans = usePlanList();
  const rebuild = useRebuildPlan();
  const start = useStartWorkout();

  const onRebuild = async (hasPlan: boolean) => {
    if (hasPlan) {
      const ok = await confirm({
        title: t('plan.rebuildTitle'),
        body: t('plan.rebuildBody'),
        confirmLabel: t('plan.rebuild'),
        cancelLabel: t('common:actions.cancel'),
      });
      if (!ok) return;
    }
    rebuild.mutate();
  };
  const rebuildError = rebuild.error ? (
    <Notice tone="danger">
      {rebuild.error instanceof ApiError && rebuild.error.status === 503
        ? t('plan.libraryNotReady')
        : errorMessage(rebuild.error, t)}
    </Notice>
  ) : null;

  const refresh = () => {
    void active.refetch();
    void plans.refetch();
  };

  if (active.isPending) return <Loading />;
  if (active.isError) {
    return (
      <Screen onRefresh={refresh} refreshing={active.isRefetching}>
        <ErrorState error={active.error} onRetry={refresh} />
      </Screen>
    );
  }

  const plan = active.data.plan;
  const weekdays = t('common:weekdays', { returnObjects: true }) as string[];
  const others = (plans.data?.items ?? []).filter((p) => p.status !== 'active');

  return (
    <Screen onRefresh={refresh} refreshing={active.isRefetching || plans.isRefetching}>
      <SyncBanner />
      {!plan ? (
        <EmptyState
          title={t('plan.none')}
          body={t('plan.noneBody')}
          action={
            <View style={{ gap: 8, alignSelf: 'stretch' }}>
              {rebuildError}
              <Button title={t('plan.build')} loading={rebuild.isPending} onPress={() => void onRebuild(false)} />
              <Button title={t('home:today.quick')} variant="secondary" onPress={() => void start(null, null)} />
            </View>
          }
        />
      ) : (
        <>
          {active.data.offline ? <Notice tone="warning">{t('plan.offline')}</Notice> : null}
          <Card tone="primary">
            <Text variant="title">{plan.name}</Text>
            <Text color="textMuted">
              {t(`split.${plan.split}`)} ·{' '}
              {t('common.week', {
                week: Math.min(planWeek(plan.startLocalDate, localDate()), plan.weeks),
                weeks: plan.weeks,
              })}
            </Text>
            <Text variant="caption">
              {t('plan.schedule')}:{' '}
              {plan.schedule
                .slice()
                .sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7))
                .map((s) => weekdays[s.weekday])
                .join(', ')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t(`source.${plan.source}`)}
            </Text>
          </Card>
          <IssueList plan={plan} />
          <Text variant="heading">{t('plan.days')}</Text>
          {plan.days.map((d) => {
            const days = plan.schedule.filter((s) => s.dayIndex === d.dayIndex).map((s) => weekdays[s.weekday]);
            return (
              <Card
                key={d.dayIndex}
                onPress={() =>
                  router.push({ pathname: '/workout/day', params: { planId: plan.id, dayIndex: String(d.dayIndex) } })
                }
                accessibilityLabel={`${d.title}. ${days.join(', ') || t('plan.notScheduled')}. ${t('common.exercises', { count: d.items.length })}`}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="heading" style={{ flex: 1 }}>
                    {d.title}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {days.join(', ') || t('plan.notScheduled')}
                  </Text>
                </View>
                <Text variant="caption" color="textMuted">
                  {t(`focus.${d.focus}`)} · {t('common.exercises', { count: d.items.length })} ·{' '}
                  {t('common.minutes', { count: d.estimatedMinutes })}
                </Text>
                <Text variant="caption">{musclesText(t, d.focusMuscles.slice(0, 5))}</Text>
              </Card>
            );
          })}
          {rebuildError}
          {rebuild.isSuccess ? <Notice tone="success">{t('plan.rebuilt')}</Notice> : null}
          <Button
            title={t('plan.rebuild')}
            variant="secondary"
            loading={rebuild.isPending}
            onPress={() => void onRebuild(true)}
          />
          <GenerateWithAi kind="workout_plan" />
        </>
      )}
      {others.length ? (
        <View style={{ gap: 8 }}>
          <Text variant="heading">{t('plan.history')}</Text>
          {others.map((p) => (
            <Card key={p.id} onPress={() => router.push({ pathname: '/workout/plan/[id]', params: { id: p.id } })}>
              <Text variant="label">{p.name}</Text>
              <Text variant="caption" color="textMuted">
                {t(`planStatus.${p.status}`)} · {p.startLocalDate} · {t(`source.${p.source}`)}
              </Text>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

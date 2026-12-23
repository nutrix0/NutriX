import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { ItemRow } from '@/features/workouts/components/ItemRow';
import { issueHighlights } from '@/features/workouts/components/IssueList';
import { musclesText } from '@/features/workouts/labels';
import { dayFromPlan } from '@/features/workouts/offlineToday';
import { useActivePlan, usePlan, useTodayWorkout } from '@/features/workouts/queries';
import { useStartWorkout } from '@/features/workouts/useStartWorkout';
import { localDate } from '@/lib/dates';

/** One training day of a plan: exercises, issues, swaps, and starting it. */
export default function PlanDayScreen() {
  const { t } = useTranslation(['workouts', 'common']);
  const { planId, dayIndex: rawDay } = useLocalSearchParams<{ planId: string; dayIndex: string }>();
  const dayIndex = Number(rawDay);
  const active = useActivePlan();
  const isActive = active.data?.plan?.id === planId;
  const remote = usePlan(planId);
  const plan = isActive ? (remote.data ?? active.data?.plan ?? undefined) : remote.data;
  const today = useTodayWorkout();
  const start = useStartWorkout();

  // A bookmarked or stale web link without a plan: back to the Workouts tab.
  if (!planId || !Number.isInteger(dayIndex)) return <Redirect href="/workouts" />;
  if (!plan) {
    if (remote.isError && !isActive) return <ErrorState error={remote.error} onRetry={() => void remote.refetch()} />;
    return <Loading />;
  }
  const day = plan.days.find((d) => d.dayIndex === dayIndex);
  if (!day) return <ErrorState error={null} />;

  const highlights = issueHighlights(plan);
  const weekdays = plan.schedule
    .filter((s) => s.dayIndex === dayIndex)
    .map((s) => (t('common:weekdaysLong', { returnObjects: true }) as string[])[s.weekday]);
  const todays = today.data?.today;
  // Today's copy carries progression suggestions and last performance; other days start from the plan.
  const startDay =
    todays?.planId === planId && todays.day?.dayIndex === dayIndex
      ? todays.day
      : dayFromPlan(plan, dayIndex, localDate());

  return (
    <Screen
      footer={
        plan.status === 'active' ? (
          <Button title={t('plan.startDay')} onPress={() => void start(plan.id, startDay)} />
        ) : undefined
      }
    >
      <Stack.Screen options={{ title: day.title }} />
      <View style={{ gap: 4 }}>
        <Text variant="title">{day.title}</Text>
        <Text color="textMuted">
          {t(`focus.${day.focus}`)} · {t('common.minutes', { count: day.estimatedMinutes })}
        </Text>
        <Text variant="caption" color="textMuted">
          {musclesText(t, day.focusMuscles)}
        </Text>
        <Text variant="caption">{weekdays.length ? weekdays.join(', ') : t('plan.notScheduled')}</Text>
      </View>
      {plan.validation && !plan.validation.valid ? <Notice tone="danger">{t('plan.errorsBody')}</Notice> : null}
      <View style={{ gap: 8 }}>
        {day.items
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((item, i) => (
            <ItemRow
              key={item.itemId}
              item={item}
              index={i}
              swapPlanId={plan.status === 'active' ? plan.id : undefined}
              highlight={highlights.get(item.itemId)}
            />
          ))}
      </View>
    </Screen>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { addWater, deleteEntry, deleteWater, logPlannedMeal } from '@/features/nutrition/actions';
import { DateSwitcher } from '@/features/nutrition/components/DateSwitcher';
import { DaySummary } from '@/features/nutrition/components/DaySummary';
import { MealSection } from '@/features/nutrition/components/MealSection';
import { NutritionSyncNotice } from '@/features/nutrition/components/NutritionSyncNotice';
import { WaterTracker } from '@/features/nutrition/components/WaterTracker';
import { mergeDay } from '@/features/nutrition/merge';
import { useCurrentMealPlan, useNutritionDay, useRegeneratePlan } from '@/features/nutrition/queries';
import { useNutritionSyncStatus, useUserId } from '@/features/nutrition/sync';
import type { MealPlan } from '@/features/nutrition/types';
import { confirm } from '@/features/workouts/confirm';
import { tap } from '@/features/workouts/haptics';
import { localDate } from '@/lib/dates';
import { AdSlot } from '@/features/billing/components/AdSlot';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Plan warnings for one day (path "days.N…") plus plan-wide ones, worded kindly by the server. */
function warningsFor(plan: MealPlan, date: string): string[] {
  const idx = plan.days.findIndex((d) => d.localDate === date);
  return plan.validation.warnings
    .filter((w) => !/^days\.\d+/.test(w.path) || w.path.startsWith(`days.${idx}.`) || w.path === `days.${idx}`)
    .map((w) => w.message)
    .filter((m, i, all) => all.indexOf(m) === i)
    .slice(0, 3);
}

export default function DietScreen() {
  const { t } = useTranslation(['nutrition', 'common']);
  const params = useLocalSearchParams<{ date?: string }>();
  const today = localDate();
  const [date, setDate] = useState(today);
  // Opening the tab with ?date= (from history) jumps to that day; adjust during render, not in an effect.
  const [paramSeen, setParamSeen] = useState<string | undefined>(undefined);
  if (params.date !== paramSeen) {
    setParamSeen(params.date);
    if (params.date && DATE_RE.test(params.date)) setDate(params.date);
  }

  const userId = useUserId();
  const dayQ = useNutritionDay(date);
  const planQ = useCurrentMealPlan();
  const regenerate = useRegeneratePlan();
  const sync = useNutritionSyncStatus();
  const day = useMemo(() => (dayQ.data ? mergeDay(dayQ.data.day, sync.entries) : null), [dayQ.data, sync.entries]);
  const plan = planQ.data?.plan ?? null;

  const onRefresh = () => {
    void dayQ.refetch();
    void planQ.refetch();
    void sync.syncNow();
  };

  const onRegenerate = async () => {
    const ok = await confirm({
      title: t('plan.regenerateTitle'),
      body: t('plan.regenerateBody'),
      confirmLabel: t('plan.regenerate'),
      cancelLabel: t('common:actions.cancel'),
    });
    if (ok) regenerate.mutate();
  };

  const header = (
    <>
      <DateSwitcher date={date} today={today} onChange={setDate} />
      <NutritionSyncNotice />
    </>
  );

  if (!day) {
    return (
      <Screen refreshing={dayQ.isRefetching} onRefresh={onRefresh}>
        {header}
        {dayQ.isError ? <ErrorState error={dayQ.error} onRetry={() => void dayQ.refetch()} /> : <Loading />}
      </Screen>
    );
  }

  const planForDay = plan && day.planId === plan.id ? plan : null;
  const warnings = planForDay ? warningsFor(planForDay, date) : [];
  // Slots with a planned meal or a logged entry; with neither, the empty card below offers logging.
  const slots = day.meals;

  return (
    <Screen refreshing={dayQ.isRefetching || planQ.isRefetching} onRefresh={onRefresh}>
      {header}
      {dayQ.data?.offline ? <Notice tone="warning">{t('offline')}</Notice> : null}
      {plan?.stale ? (
        <Notice tone="info" title={t('plan.staleTitle')}>
          <View style={{ gap: 8 }}>
            <Text variant="caption">{t('plan.staleBody')}</Text>
            <Button
              title={t('plan.regenerate')}
              size="sm"
              loading={regenerate.isPending}
              onPress={() => void onRegenerate()}
            />
          </View>
        </Notice>
      ) : null}
      {regenerate.error ? <Notice tone="danger">{errorMessage(regenerate.error, t)}</Notice> : null}
      {planQ.isError && !plan ? <Notice tone="warning">{t('plan.unavailable')}</Notice> : null}
      {warnings.length ? (
        <Notice tone="info" title={t('plan.notesTitle')}>
          {warnings.map((w) => (
            <Text key={w} variant="caption">
              • {w}
            </Text>
          ))}
        </Notice>
      ) : null}

      <DaySummary day={day} />

      <WaterTracker
        water={day.water}
        showTarget={day.display.showWaterTarget}
        onAdd={(ml) => userId && void addWater(userId, date, ml)}
        onUndo={() => {
          const last = day.water.entries[day.water.entries.length - 1];
          if (userId && last) void deleteWater(userId, last);
        }}
      />

      {slots.map((meal) => (
        <MealSection
          key={meal.slot}
          meal={meal}
          canSwap={!!planForDay && !dayQ.data?.offline}
          onAtePlanned={() => {
            if (!userId || !meal.planned || !day.planId) return;
            tap('success', t('plan.loggedAnnounce'));
            void logPlannedMeal(userId, { date, planId: day.planId, meal: meal.planned });
          }}
          onLog={() => router.push({ pathname: '/diet/log', params: { date, slot: meal.slot } })}
          onSwap={(item) =>
            router.push({ pathname: '/diet/swap', params: { date, slot: meal.slot, index: String(item.index) } })
          }
          onDelete={(entry) => userId && void deleteEntry(userId, entry)}
        />
      ))}

      {!slots.length ? (
        <Card>
          <Text variant="heading">{t('empty.title')}</Text>
          <Text color="textMuted">{t('empty.body')}</Text>
          <Button title={t('meal.log')} onPress={() => router.push({ pathname: '/diet/log', params: { date } })} />
        </Card>
      ) : null}

      <AdSlot screen="diet" />

      <View style={{ gap: 8 }}>
        <Button title={t('links.week')} variant="secondary" onPress={() => router.push('/diet/week')} />
        <Button title={t('links.shopping')} variant="secondary" onPress={() => router.push('/diet/shopping')} />
        <Button title={t('links.history')} variant="ghost" onPress={() => router.push('/diet/history')} />
      </View>
      <Text variant="caption" color="textMuted" align="center">
        {t('disclaimer')}
      </Text>
    </Screen>
  );
}

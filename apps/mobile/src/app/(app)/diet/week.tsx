import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { GenerateWithAi } from '@/features/ai/GenerateWithAi';
import { formatGrams, formatNumber } from '@/features/nutrition/format';
import { dateLabel, portionText, slotName } from '@/features/nutrition/labels';
import { useCurrentMealPlan, useRegeneratePlan } from '@/features/nutrition/queries';
import { confirm } from '@/features/workouts/confirm';
import { localDate } from '@/lib/dates';

/** The week's plan, day by day, with regenerate and a link to the shopping list. */
export default function WeekPlanScreen() {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const lang = i18n.language;
  const planQ = useCurrentMealPlan();
  const regenerate = useRegeneratePlan();
  const today = localDate();

  if (planQ.isPending || planQ.isError) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('week.title') }} />
        {planQ.isError ? <ErrorState error={planQ.error} onRetry={() => void planQ.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  const { plan, offline } = planQ.data;
  const onRegenerate = async () => {
    const ok = await confirm({
      title: t('plan.regenerateTitle'),
      body: t('plan.regenerateBody'),
      confirmLabel: t('plan.regenerate'),
      cancelLabel: t('common:actions.cancel'),
    });
    if (ok) regenerate.mutate();
  };

  return (
    <Screen refreshing={planQ.isRefetching} onRefresh={() => void planQ.refetch()}>
      <Stack.Screen options={{ title: t('week.title') }} />
      <Text color="textMuted">
        {t('week.range', {
          from: dateLabel(t, plan.weekStart, today, lang),
          to: dateLabel(t, plan.weekEnd, today, lang),
        })}{' '}
        · {t(`plan.source.${plan.source}`)}
      </Text>
      {offline ? <Notice tone="warning">{t('offline')}</Notice> : null}
      {plan.stale ? (
        <Notice tone="info" title={t('plan.staleTitle')}>
          {t('plan.staleBody')}
        </Notice>
      ) : null}
      {plan.notes.length ? (
        <Notice tone="info" title={t('plan.notesTitle')}>
          {plan.notes.slice(0, 4).map((n, i) => (
            <Text key={i} variant="caption">
              • {n.message}
            </Text>
          ))}
        </Notice>
      ) : null}
      {regenerate.error ? <Notice tone="danger">{errorMessage(regenerate.error, t)}</Notice> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          title={t('plan.regenerate')}
          variant="secondary"
          style={{ flex: 1 }}
          loading={regenerate.isPending}
          disabled={offline}
          onPress={() => void onRegenerate()}
        />
        <Button
          title={t('links.shopping')}
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => router.push('/diet/shopping')}
        />
      </View>
      {!offline ? <GenerateWithAi kind="meal_plan" /> : null}

      {plan.days.map((d) => (
        <Card key={d.localDate} tone={d.localDate === today ? 'primary' : 'default'}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="heading" style={{ flex: 1 }}>
              {dateLabel(t, d.localDate, today, lang)}
            </Text>
            {d.training ? (
              <Text variant="caption" color="primary">
                {t('week.training')}
              </Text>
            ) : null}
          </View>
          <Text variant="caption" color="textMuted">
            {[
              d.totals.kcal !== null ? `${formatNumber(Math.round(d.totals.kcal), lang)} kcal` : null,
              t('entry.protein', { g: formatGrams(d.totals.proteinG, lang) }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {d.meals.map((m) => (
            <View key={m.slot} style={{ gap: 2 }}>
              <Text variant="label">{slotName(t, m.slot)}</Text>
              {m.items.map((it) => (
                <Text key={it.index} variant="caption">
                  • {it.name ?? t('entry.unknown')}
                  {it.servingLabel ? ` — ${portionText(it.quantity, it.servingLabel, lang)}` : ''}
                </Text>
              ))}
            </View>
          ))}
          <Button
            title={t('week.openDay')}
            variant="ghost"
            size="sm"
            onPress={() => router.navigate({ pathname: '/diet', params: { date: d.localDate } })}
          />
        </Card>
      ))}
    </Screen>
  );
}

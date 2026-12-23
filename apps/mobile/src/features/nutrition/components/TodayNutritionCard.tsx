import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, ProgressBar, Text } from '@/components/ui';
import { localDate } from '@/lib/dates';
import { approxKcal, formatGrams, formatNumber, fraction } from '../format';
import { mergeDay } from '../merge';
import { useNutritionDay } from '../queries';
import { useNutritionSyncStatus } from '../sync';

/** Today tab: eaten vs target (or protein only when calories are hidden) and water. */
export function TodayNutritionCard() {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const lang = i18n.language;
  const date = localDate();
  const q = useNutritionDay(date);
  const sync = useNutritionSyncStatus();
  const day = useMemo(() => (q.data ? mergeDay(q.data.day, sync.entries) : null), [q.data, sync.entries]);

  if (!day) {
    return (
      <Card onPress={() => router.navigate('/diet')} accessibilityLabel={t('todayCard.title')}>
        <Text variant="heading">{t('todayCard.title')}</Text>
        <Text color="textMuted">{q.isError ? t('todayCard.unavailable') : t('common:states.loading')}</Text>
      </Card>
    );
  }

  const kcal = day.progress.kcal;
  const showKcal = day.display.showCalorieNumbers && kcal !== null;
  const waterTarget = day.display.showWaterTarget ? day.water.targetMl : null;
  return (
    <Card>
      <Text variant="heading">{t('todayCard.title')}</Text>
      {showKcal && kcal ? (
        <View style={{ gap: 4 }}>
          <Text variant="label">
            {t('todayCard.kcal', {
              eaten: approxKcal(day.totals.kcal, day.uncertaintyPct, lang) ?? '0',
              target: formatNumber(kcal.target, lang),
            })}
          </Text>
          <ProgressBar value={fraction(kcal.consumed, kcal.target)} label={t('summary.energy')} />
        </View>
      ) : null}
      <View style={{ gap: 4 }}>
        <Text variant="label">
          {t('todayCard.protein', {
            eaten: formatGrams(day.progress.proteinG.consumed, lang),
            target: formatNumber(day.progress.proteinG.target, lang),
          })}
        </Text>
        <ProgressBar
          value={fraction(day.progress.proteinG.consumed, day.progress.proteinG.target)}
          label={t('macros.protein')}
        />
      </View>
      <Text variant="caption" color="textMuted">
        {waterTarget
          ? t('todayCard.water', { ml: formatNumber(day.water.ml, lang), target: formatNumber(waterTarget, lang) })
          : t('todayCard.waterNoTarget', { ml: formatNumber(day.water.ml, lang) })}
      </Text>
      <Button title={t('todayCard.open')} variant="secondary" onPress={() => router.navigate('/diet')} />
    </Card>
  );
}

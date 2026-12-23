import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card, ProgressBar, Text } from '@/components/ui';
import { approxKcal, formatGrams, formatNumber, fraction } from '../format';
import type { MergedDay, Progress } from '../merge';

function MacroCell({ label, p, unit }: { label: string; p: Progress; unit: string }) {
  const { i18n } = useTranslation();
  return (
    <View
      style={{ flex: 1, gap: 4 }}
      accessible
      accessibilityLabel={`${label}: ${formatGrams(p.consumed, i18n.language)} / ${p.target} ${unit}`}
    >
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="label">
        {formatGrams(p.consumed, i18n.language)}
        <Text variant="caption" color="textMuted">
          {' '}
          / {formatNumber(p.target, i18n.language)} {unit}
        </Text>
      </Text>
      <ProgressBar value={fraction(p.consumed, p.target)} label={label} />
    </View>
  );
}

/** Calories (≈ value ± %) and protein vs target, plus carbs/fat/fibre. Calories hidden → portions message. */
export function DaySummary({ day }: { day: MergedDay }) {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const lang = i18n.language;
  const kcal = day.progress.kcal;
  const shown = day.display.showCalorieNumbers && kcal !== null;
  const eaten = shown ? approxKcal(day.totals.kcal, day.uncertaintyPct, lang) : null;
  return (
    <Card>
      {shown && kcal ? (
        <View style={{ gap: 6 }}>
          <Text variant="caption" color="textMuted">
            {t('summary.energy')}
          </Text>
          <Text
            variant="title"
            heading={false}
            accessibilityLabel={t('summary.kcalA11y', { eaten: eaten ?? '0', target: kcal.target })}
          >
            {eaten ?? '0'}
            <Text color="textMuted"> {t('summary.ofTarget', { target: formatNumber(kcal.target, lang) })}</Text>
          </Text>
          <ProgressBar value={fraction(kcal.consumed, kcal.target)} label={t('summary.energy')} />
          <Text variant="caption" color="textMuted">
            {kcal.remaining >= 0
              ? t('summary.remaining', { kcal: formatNumber(Math.round(kcal.remaining), lang) })
              : t('summary.over', { kcal: formatNumber(Math.round(-kcal.remaining), lang) })}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          <Text variant="heading">{t('summary.portionsTitle')}</Text>
          <Text variant="caption" color="textMuted">
            {t('summary.portionsBody')}
          </Text>
        </View>
      )}
      <MacroCell label={t('macros.protein')} p={day.progress.proteinG} unit={t('common:units.g')} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <MacroCell label={t('macros.carbs')} p={day.progress.carbsG} unit={t('common:units.g')} />
        <MacroCell label={t('macros.fat')} p={day.progress.fatG} unit={t('common:units.g')} />
        <MacroCell label={t('macros.fibre')} p={day.progress.fibreG} unit={t('common:units.g')} />
      </View>
    </Card>
  );
}

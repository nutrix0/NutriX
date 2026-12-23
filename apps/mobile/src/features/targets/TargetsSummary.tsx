import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from '@/components/ui';
import { useEffectiveTextScale } from '@/theme/fontScale';
import { useTheme } from '@/theme/ThemeProvider';
import type { TargetsResult } from './api';
import { formatInt, mlToLitres } from './format';

export const metricRowStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

export function Metric({ label, value, unit, hint }: { label: string; value: string; unit?: string; hint?: string }) {
  const { colors, radius, fontScale } = useTheme();
  // Rows wrap once large text makes the tiles too narrow for whole words.
  const minWidth = 92 * useEffectiveTextScale(fontScale);
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ''}${hint ? `. ${hint}` : ''}`}
      style={[styles.metric, { minWidth, backgroundColor: colors.surfaceAlt, borderRadius: radius.md }]}
    >
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="heading">
        {value}
        {unit ? <Text variant="caption" color="textMuted">{` ${unit}`}</Text> : null}
      </Text>
      {hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Daily targets at a glance. Respects `display.showCalorieNumbers`: when screening advises
 * against numbers, calories stay hidden unless the user chooses to see them.
 */
export function TargetsSummary({ targets }: { targets: TargetsResult }) {
  const { t, i18n } = useTranslation(['targets', 'common']);
  const lang = i18n.language;
  const [reveal, setReveal] = useState(false);
  const showNumbers = targets.display.showCalorieNumbers || reveal;
  const { energy, macros } = targets;
  return (
    <View style={{ gap: 8 }}>
      {showNumbers ? (
        <View style={styles.row}>
          <Metric
            label={t('targets:calories')}
            value={formatInt(energy.calories, lang)}
            unit={t('common:units.kcal')}
            hint={t('targets:range', {
              min: formatInt(energy.calorieRange.min, lang),
              max: formatInt(energy.calorieRange.max, lang),
            })}
          />
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Text variant="caption">{t('targets:numbersHidden')}</Text>
          <Button size="sm" variant="ghost" title={t('targets:showNumbers')} onPress={() => setReveal(true)} />
        </View>
      )}
      <View style={styles.row}>
        <Metric label={t('targets:protein')} value={formatInt(macros.proteinG, lang)} unit={t('common:units.g')} />
        {showNumbers ? (
          <>
            <Metric label={t('targets:carbs')} value={formatInt(macros.carbsG, lang)} unit={t('common:units.g')} />
            <Metric label={t('targets:fat')} value={formatInt(macros.fatG, lang)} unit={t('common:units.g')} />
          </>
        ) : null}
      </View>
      <View style={styles.row}>
        <Metric label={t('targets:fibre')} value={formatInt(macros.fibreG, lang)} unit={t('common:units.g')} />
        <Metric label={t('targets:water')} value={mlToLitres(targets.waterMl, lang)} unit={t('targets:litres')} />
      </View>
      <View style={styles.row}>
        <Metric
          label={t('targets:workouts')}
          value={t('targets:perWeek', { count: targets.training.sessionsPerWeek })}
          hint={t('targets:minutesEach', { count: targets.training.sessionMinutes })}
        />
        <Metric label={t('targets:intensity')} value={t(`targets:intensityCap.${targets.training.intensityCap}`)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flex: 1, padding: 12, gap: 2, minHeight: 64 },
});

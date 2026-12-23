import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { approxKcal, formatGrams, formatNumber } from '../format';
import type { Nutrients } from '../types';

/** Nutrition table for one portion, with the ± on energy. Calories hidden → no energy row. */
export function NutritionFacts({ nutrients, uncertaintyPct }: { nutrients: Nutrients; uncertaintyPct: number }) {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const { colors } = useTheme();
  const lang = i18n.language;
  const g = t('common:units.g');
  const rows: [string, string][] = [];
  if (nutrients.kcal !== null)
    rows.push([t('macros.energy'), `${approxKcal(nutrients.kcal, uncertaintyPct, lang)} kcal`]);
  rows.push(
    [t('macros.protein'), `${formatGrams(nutrients.proteinG, lang)} ${g}`],
    [t('macros.carbs'), `${formatGrams(nutrients.carbsG, lang)} ${g}`],
    [t('macros.fat'), `${formatGrams(nutrients.fatG, lang)} ${g}`],
    [t('macros.fibre'), `${formatGrams(nutrients.fibreG, lang)} ${g}`],
    [t('macros.sugar'), `${formatGrams(nutrients.sugarG, lang)} ${g}`],
    [t('macros.sodium'), `${formatNumber(Math.round(nutrients.sodiumMg), lang)} mg`],
  );
  return (
    <View accessibilityRole="summary">
      {rows.map(([label, value]) => (
        <View
          key={label}
          style={[styles.row, { borderColor: colors.border }]}
          accessible
          accessibilityLabel={`${label}: ${value}`}
        >
          <Text>{label}</Text>
          <Text variant="label">{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LayoutAnimationConfig } from 'react-native-reanimated';
import { Button, Card, Text } from '@/components/ui';
import { MOTION_MS } from '@/components/ui/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { formatGrams, formatNumber } from '../format';
import { portionText, slotName } from '../labels';
import type { DayEntry, MergedMeal } from '../merge';
import type { PlannedItem } from '../types';
import { EntryRow } from './EntryRow';

function facts(n: { kcal: number | null; proteinG: number }, lang: string, proteinLabel: (g: string) => string) {
  return [
    n.kcal !== null ? `${formatNumber(Math.round(n.kcal), lang)} kcal` : null,
    proteinLabel(formatGrams(n.proteinG, lang)),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A meal slot: the planned dishes (eat as planned / swap) and what was actually logged. */
export function MealSection({
  meal,
  canSwap,
  onAtePlanned,
  onLog,
  onSwap,
  onDelete,
}: {
  meal: MergedMeal;
  canSwap: boolean;
  onAtePlanned: () => void;
  onLog: () => void;
  onSwap: (item: PlannedItem) => void;
  onDelete: (entry: DayEntry) => void;
}) {
  const { t, i18n } = useTranslation('nutrition');
  const { colors } = useTheme();
  const lang = i18n.language;
  const proteinLabel = (g: string) => t('entry.protein', { g });
  const planned = meal.planned;
  return (
    <Card>
      <View style={styles.header}>
        <Text variant="heading" style={{ flex: 1 }}>
          {slotName(t, meal.slot)}
        </Text>
        {meal.entries.length ? (
          <Text variant="caption" color="textMuted">
            {facts(meal.totals, lang, proteinLabel)}
          </Text>
        ) : null}
      </View>

      {planned && planned.items.length ? (
        <View style={[styles.planned, { backgroundColor: colors.surfaceAlt }]}>
          <Text variant="caption" color="textMuted">
            {planned.logged ? t('meal.plannedDone') : t('meal.planned')}
          </Text>
          {planned.items.map((it) => (
            <View key={it.index} style={styles.plannedRow}>
              <View style={{ flex: 1 }}>
                <Text variant="label">{it.name ?? t('entry.unknown')}</Text>
                <Text variant="caption" color="textMuted">
                  {[portionText(it.quantity, it.servingLabel, lang), facts(it.nutrients, lang, proteinLabel)]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {canSwap ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('meal.swapItem', { name: it.name ?? '' })}
                  onPress={() => onSwap(it)}
                  style={styles.swap}
                  hitSlop={4}
                >
                  <Ionicons name="swap-horizontal" size={18} color={colors.primary} />
                  <Text variant="caption" color="primary">
                    {t('meal.swap')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))}
          {!planned.logged ? <Button title={t('meal.atePlanned')} onPress={onAtePlanned} /> : null}
        </View>
      ) : null}

      {/* Entries already there when the screen opens stay still; a newly logged one slides in. */}
      <LayoutAnimationConfig skipEntering>
        {meal.entries.map((e) => (
          <Animated.View key={e.clientId} entering={FadeInDown.duration(MOTION_MS)} exiting={FadeOut.duration(120)}>
            <EntryRow entry={e} onDelete={() => onDelete(e)} />
          </Animated.View>
        ))}
      </LayoutAnimationConfig>

      <Button
        title={planned?.items.length ? t('meal.logOther') : t('meal.log')}
        variant="secondary"
        icon={<Ionicons name="add" size={18} color={colors.text} />}
        onPress={onLog}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planned: { borderRadius: 12, padding: 12, gap: 8 },
  plannedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swap: { minHeight: 48, minWidth: 56, alignItems: 'center', justifyContent: 'center' },
});

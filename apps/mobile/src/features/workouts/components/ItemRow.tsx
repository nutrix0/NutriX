import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { prescription, suggestionText } from '../labels';
import type { PlanItem, TodayItem } from '../types';

interface Props {
  item: TodayItem | PlanItem;
  index: number;
  /** Shows a swap button that opens the swap screen for this plan item. */
  swapPlanId?: string;
  highlight?: 'error' | 'warning';
}

/** One exercise of a plan day: name, prescription, suggestion; tap for how-to. */
export function ItemRow({ item, index, swapPlanId, highlight }: Props) {
  const { t } = useTranslation(['workouts', 'common']);
  const { colors, radius } = useTheme();
  const suggestion = 'suggestion' in item ? suggestionText(t, item.suggestion) : null;
  const name = item.exercise?.name ?? t('common.unknownExercise');
  const border = highlight === 'error' ? colors.danger : highlight === 'warning' ? colors.warning : colors.border;
  return (
    <View style={[styles.row, { borderColor: border, borderRadius: radius.md, backgroundColor: colors.surface }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${index + 1}. ${name}. ${prescription(t, item)}`}
        accessibilityHint={t('session.details')}
        disabled={!item.exercise}
        onPress={() =>
          item.exercise &&
          router.push({ pathname: '/workout/exercise/[idOrSlug]', params: { idOrSlug: item.exercise.slug } })
        }
        style={styles.main}
      >
        <Text variant="caption" color="textMuted" style={styles.index}>
          {index + 1}
        </Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label">{name}</Text>
          <Text variant="caption" color="textMuted">
            {prescription(t, item)}
          </Text>
          {suggestion ? (
            <Text variant="caption" color="primary">
              {suggestion}
            </Text>
          ) : null}
        </View>
        {item.exercise ? <Ionicons name="information-circle-outline" size={22} color={colors.textMuted} /> : null}
      </Pressable>
      {swapPlanId ? (
        <Button
          title={t('session.swap')}
          size="sm"
          variant={highlight === 'error' ? 'primary' : 'ghost'}
          accessibilityLabel={`${t('session.swap')}: ${name}`}
          onPress={() =>
            router.push({ pathname: '/workout/swap', params: { planId: swapPlanId, itemId: item.itemId } })
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 8 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  index: { width: 18, textAlign: 'center' },
});

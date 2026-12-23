import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { formatGrams, formatNumber } from '../format';
import type { FoodSearchItem } from '../types';

/** A search/recent result: name, default serving with kcal and protein, and a "not suitable" badge. */
export function ItemResultRow({
  item,
  selected,
  onPress,
}: {
  item: Pick<FoodSearchItem, 'id' | 'name' | 'kind' | 'serving' | 'perServing' | 'safeForUser' | 'reasons'>;
  selected?: boolean;
  onPress: () => void;
}) {
  const { t, i18n } = useTranslation('nutrition');
  const { colors, radius } = useTheme();
  const lang = i18n.language;
  const n = item.perServing;
  const facts = [
    n.kcal !== null ? `${formatNumber(Math.round(n.kcal), lang)} kcal` : null,
    t('entry.protein', { g: formatGrams(n.proteinG, lang) }),
  ]
    .filter(Boolean)
    .join(' · ');
  const unsafe = item.safeForUser === false;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={`${item.name}. ${item.serving.label}. ${facts}${unsafe ? `. ${t('item.notSuitable')}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderRadius: radius.md,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label">{item.name}</Text>
        <Text variant="caption" color="textMuted">
          {item.serving.label} · {facts}
        </Text>
        {unsafe ? (
          <Text variant="caption" color="danger">
            {t('item.notSuitable')}
            {item.reasons?.length ? `: ${item.reasons.map((r) => r.message).join('; ')}` : ''}
          </Text>
        ) : null}
      </View>
      <Text variant="caption" color="textMuted">
        {t(`kind.${item.kind}`)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, padding: 12, minHeight: 56 },
});

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { formatGrams, formatNumber } from '../format';
import { portionText } from '../labels';
import type { DayEntry } from '../merge';

/** One logged item: name, portion, kcal/protein, "not synced yet" marker, delete. */
export function EntryRow({ entry, onDelete }: { entry: DayEntry; onDelete: () => void }) {
  const { t, i18n } = useTranslation('nutrition');
  const { colors } = useTheme();
  const lang = i18n.language;
  const name = entry.name ?? t('entry.unknown');
  const portion = portionText(entry.quantity, entry.servingLabel, lang);
  const facts = [
    entry.nutrients.kcal !== null ? `${formatNumber(Math.round(entry.nutrients.kcal), lang)} kcal` : null,
    t('entry.protein', { g: formatGrams(entry.nutrients.proteinG, lang) }),
  ]
    .filter(Boolean)
    .join(' · ');
  const openable = entry.kind !== 'custom' && (entry.slug ?? entry.itemId);
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <Pressable
        style={{ flex: 1, gap: 2, paddingVertical: 8 }}
        disabled={!openable}
        accessibilityRole={openable ? 'button' : undefined}
        accessibilityLabel={`${name}. ${portion}. ${facts}${entry.pending ? `. ${t('entry.pending')}` : ''}`}
        onPress={() =>
          openable &&
          router.push({ pathname: '/diet/item/[idOrSlug]', params: { idOrSlug: String(entry.slug ?? entry.itemId) } })
        }
      >
        <Text variant="label">{name}</Text>
        {portion ? (
          <Text variant="caption" color="textMuted">
            {portion}
          </Text>
        ) : null}
        <Text variant="caption">{facts}</Text>
        {entry.failed ? (
          <Text variant="caption" color="danger">
            {t('entry.failed')}: {entry.errors.map((e) => (e.path ? `${e.path} ${e.message}` : e.message)).join('; ')}
          </Text>
        ) : entry.pending ? (
          <Text variant="caption" color="warning">
            {t('entry.pending')}
          </Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('entry.delete', { name })}
        onPress={onDelete}
        hitSlop={6}
        style={styles.delete}
      >
        <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
  delete: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
});

import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { addDays } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { dateLabel } from '../labels';

/** ‹ Today › — earlier days are allowed (logging late), later than tomorrow isn't. */
export function DateSwitcher({
  date,
  today,
  onChange,
}: {
  date: string;
  today: string;
  onChange: (d: string) => void;
}) {
  const { t, i18n } = useTranslation('nutrition');
  const { colors, radius } = useTheme();
  const canForward = date < addDays(today, 1);
  const label = dateLabel(t, date, today, i18n.language);
  return (
    <View
      style={[styles.row, { backgroundColor: colors.surface, borderRadius: radius.md, borderColor: colors.border }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('date.previous')}
        onPress={() => onChange(addDays(date, -1))}
        style={styles.btn}
      >
        <Ionicons name="chevron-back" size={24} color={colors.primary} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('date.backToToday')}
        accessibilityHint={label}
        disabled={date === today}
        onPress={() => onChange(today)}
        style={styles.center}
      >
        <Text variant="heading" align="center">
          {label}
        </Text>
        {date !== today ? (
          <Text variant="caption" color="primary" align="center">
            {t('date.backToToday')}
          </Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('date.next')}
        accessibilityState={{ disabled: !canForward }}
        disabled={!canForward}
        onPress={() => onChange(addDays(date, 1))}
        style={[styles.btn, !canForward && { opacity: 0.3 }]}
      >
        <Ionicons name="chevron-forward" size={24} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, minHeight: 56 },
  btn: { width: TOUCH_TARGET + 8, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, paddingVertical: 6 },
});

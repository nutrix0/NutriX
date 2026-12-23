import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

/** Five stars as a radio group (each star is a 48 dp target with its own label). */
export function StarRating({
  value,
  onChange,
  label,
  error,
}: {
  value: number | null;
  onChange: (rating: number) => void;
  label?: string;
  error?: string | undefined;
}) {
  const { t } = useTranslation('support');
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant="label" color="textMuted">
          {label}
        </Text>
      ) : null}
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {[1, 2, 3, 4, 5].map((n) => {
          const on = value !== null && n <= value;
          return (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === n }}
              accessibilityLabel={t('feedback.star', { count: n })}
              onPress={() => onChange(n)}
              hitSlop={4}
              style={styles.star}
            >
              <Ionicons name={on ? 'star' : 'star-outline'} size={32} color={on ? colors.accent : colors.textMuted} />
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: { flexDirection: 'row', gap: 4 },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});

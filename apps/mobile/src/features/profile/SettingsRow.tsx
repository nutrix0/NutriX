import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** A tappable list row with icon, title, optional hint and a chevron. */
export function SettingsRow({
  icon,
  title,
  hint,
  onPress,
  tone = 'default',
  trailing,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  trailing?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const color = tone === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      // No accessibilityLabel: the name comes from what's shown (title, hint, trailing value), so
      // voice control users can say what they see (WCAG 2.5.3).
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border },
        pressed && { backgroundColor: colors.surfaceAlt },
      ]}
    >
      <Ionicons name={icon} size={22} color={tone === 'danger' ? colors.danger : colors.primary} />
      <View style={styles.text}>
        <Text variant="label" style={{ color }}>
          {title}
        </Text>
        {hint ? (
          <Text variant="caption" color="textMuted">
            {hint}
          </Text>
        ) : null}
      </View>
      {trailing}
      {tone === 'default' ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

export function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="caption" color="textMuted" style={styles.groupTitle} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      <View
        style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: 2 },
  groupTitle: { paddingHorizontal: 4, letterSpacing: 0.5, fontWeight: '600' },
  group: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
});

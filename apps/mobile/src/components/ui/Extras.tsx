import { Pressable, StyleSheet, View } from 'react-native';
import { useEffectiveTextScale } from '@/theme/fontScale';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorName } from '@/theme/tokens';
import { Text } from './Text';

/** Serif section title with an optional overline and a text action on the right. */
export function SectionHeader({
  title,
  overline,
  action,
  onAction,
}: {
  title: string;
  overline?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        {overline ? (
          <Text variant="overline" color="accent">
            {overline}
          </Text>
        ) : null}
        <Text variant="heading">{title}</Text>
      </View>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12} style={styles.action}>
          <Text variant="label" color="primary">
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A number with a small label underneath (in a row of tiles). */
export function StatTile({
  value,
  label,
  unit,
  onDark,
}: {
  value: string;
  label: string;
  unit?: string;
  onDark?: boolean;
}) {
  const { colors, radius, fontScale } = useTheme();
  // Rows of tiles wrap (`flexWrap`) once large text makes three in a row too narrow for their labels.
  const minWidth = 92 * useEffectiveTextScale(fontScale);
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ''}`}
      style={[
        styles.tile,
        {
          minWidth,
          borderRadius: radius.md,
          backgroundColor: onDark ? 'rgba(255,255,255,0.06)' : colors.surface,
          borderColor: onDark ? 'rgba(255,255,255,0.12)' : colors.border,
        },
      ]}
    >
      <View style={styles.valueRow}>
        <Text variant="title" heading={false} color={onDark ? 'onInverse' : 'text'} style={styles.value}>
          {value}
        </Text>
        {unit ? (
          <Text variant="caption" color={onDark ? 'onInverseMuted' : 'textMuted'}>
            {unit}
          </Text>
        ) : null}
      </View>
      <Text variant="overline" color={onDark ? 'onInverseMuted' : 'textMuted'}>
        {label}
      </Text>
    </View>
  );
}

/** Hairline divider; `accent` draws a short brass rule (editorial separator). */
export function Divider({ accent }: { accent?: boolean }) {
  const { colors } = useTheme();
  if (accent) return <View style={[styles.rule, { backgroundColor: colors.accentStrong }]} />;
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

/** Small rounded label (diet type, status, "PR"). */
export function Pill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'primary' | 'accent' | 'danger';
}) {
  const { colors, radius } = useTheme();
  const map: Record<string, [string, ColorName]> = {
    neutral: [colors.surfaceAlt, 'textMuted'],
    primary: [colors.primarySoft, 'primary'],
    accent: [colors.accentSoft, 'accent'],
    danger: [colors.dangerSoft, 'danger'],
  };
  const [bg, fg] = map[tone] ?? map.neutral!;
  return (
    <View style={[styles.pill, { backgroundColor: bg, borderRadius: radius.pill }]}>
      <Text variant="caption" color={fg} style={styles.pillText}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  flex: { flex: 1, gap: 2 },
  action: { paddingVertical: 4 },
  tile: { flex: 1, padding: 14, gap: 4, borderWidth: StyleSheet.hairlineWidth },
  valueRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 4 },
  value: { fontSize: 28, lineHeight: 32 },
  rule: { width: 40, height: 2, borderRadius: 1 },
  pill: { paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 12 },
});

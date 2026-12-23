import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

type Tone = 'info' | 'success' | 'warning' | 'danger';

export function Notice({
  tone = 'info',
  title,
  children,
}: {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
}) {
  const { colors, radius, spacing } = useTheme();
  const map = {
    info: [colors.infoSoft, colors.info],
    success: [colors.primarySoft, colors.primary],
    warning: [colors.warningSoft, colors.warning],
    danger: [colors.dangerSoft, colors.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      style={[styles.box, { backgroundColor: bg, borderLeftColor: fg, borderRadius: radius.md, padding: spacing.md }]}
    >
      {title ? (
        <Text variant="label" style={{ color: fg }}>
          {title}
        </Text>
      ) : null}
      {typeof children === 'string' ? <Text variant="caption">{children}</Text> : children}
    </View>
  );
}

const styles = StyleSheet.create({ box: { borderLeftWidth: 4, gap: 4 } });

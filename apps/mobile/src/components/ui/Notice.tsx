import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { announce, textOf } from '@/lib/announce';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

type Tone = 'info' | 'success' | 'warning' | 'danger';
const ICONS = {
  info: 'information-circle-outline',
  success: 'checkmark-circle-outline',
  warning: 'alert-circle-outline',
  danger: 'warning-outline',
} as const;

export function Notice({
  tone = 'info',
  title,
  children,
  announce: shouldAnnounce = tone === 'success' || tone === 'danger',
}: {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
  /** Read the message out when it appears (default for success and danger: results of an action). */
  announce?: boolean;
}) {
  const { colors, radius, spacing } = useTheme();
  const message = [title, textOf(children)].filter(Boolean).join('. ');
  useEffect(() => {
    if (shouldAnnounce && message) announce(message);
  }, [shouldAnnounce, message]);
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
      style={[styles.box, { backgroundColor: bg, borderRadius: radius.md, padding: spacing.md }]}
    >
      <Ionicons name={ICONS[tone]} size={20} color={fg} style={styles.icon} />
      <View style={styles.body}>
        {title ? (
          <Text variant="label" style={{ color: fg }}>
            {title}
          </Text>
        ) : null}
        {typeof children === 'string' ? <Text variant="caption">{children}</Text> : children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  icon: { marginTop: 1 },
  body: { flex: 1, gap: 3 },
});

import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

export interface CardProps extends ViewProps {
  onPress?: () => void;
  accessibilityLabel?: string;
  tone?: 'default' | 'soft' | 'primary';
}

export function Card({ onPress, style, tone = 'default', children, ...rest }: CardProps) {
  const { colors, radius, spacing } = useTheme();
  const bg = tone === 'soft' ? colors.surfaceAlt : tone === 'primary' ? colors.primarySoft : colors.surface;
  const base = [
    styles.card,
    { backgroundColor: bg, borderRadius: radius.lg, padding: spacing.lg, borderColor: colors.border },
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View style={base} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ card: { borderWidth: StyleSheet.hairlineWidth, gap: 8 } });

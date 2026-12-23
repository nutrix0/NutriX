import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { Text } from './Text';

/**
 * - primary: forest, the main action of a screen
 * - accent: brass, celebratory or on dark "feature" panels
 * - secondary / outline: hairline outline on the surface
 * - ghost: text-only
 * - danger: destructive
 * - onDark: outline for dark panels (welcome hero, feature cards)
 */
type Variant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'onDark';

export interface ButtonProps extends Omit<PressableProps, 'children'> {
  title: string;
  variant?: Variant;
  loading?: boolean;
  icon?: React.ReactNode;
  size?: 'md' | 'sm';
}

export function Button({
  title,
  variant = 'primary',
  loading,
  disabled,
  icon,
  size = 'md',
  style,
  ...rest
}: ButtonProps) {
  const { colors, radius } = useTheme();
  const inactive = disabled || loading;
  const look: Record<Variant, { bg: string; pressed: string; fg: string; border?: string }> = {
    primary: { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.onPrimary },
    accent: { bg: colors.accentStrong, pressed: colors.accent, fg: colors.onAccent },
    secondary: { bg: 'transparent', pressed: colors.surfaceAlt, fg: colors.text, border: colors.border },
    outline: { bg: 'transparent', pressed: colors.primarySoft, fg: colors.primary, border: colors.primary },
    ghost: { bg: 'transparent', pressed: colors.surfaceAlt, fg: colors.primary },
    danger: { bg: colors.danger, pressed: colors.danger, fg: colors.onPrimary },
    onDark: {
      bg: 'transparent',
      pressed: 'rgba(255,255,255,0.08)',
      fg: colors.onInverse,
      border: colors.onInverseMuted,
    },
  };
  const v = look[variant];
  const fg = variant === 'danger' ? '#FFFFFF' : v.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      accessibilityLabel={title}
      disabled={inactive}
      style={(state) => [
        styles.base,
        {
          backgroundColor: state.pressed ? v.pressed : v.bg,
          borderRadius: radius.md,
          minHeight: size === 'sm' ? 40 : TOUCH_TARGET + 4,
          paddingHorizontal: size === 'sm' ? 14 : 22,
          opacity: inactive ? 0.5 : 1,
          borderWidth: v.border ? 1 : 0,
          borderColor: v.border,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator color={fg} /> : icon}
        <Text variant="label" style={{ color: fg, fontSize: size === 'sm' ? 14 : 15, letterSpacing: 0.3 }}>
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

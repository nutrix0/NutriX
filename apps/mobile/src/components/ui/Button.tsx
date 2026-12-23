import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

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
  const bg = { primary: colors.primary, secondary: colors.surfaceAlt, ghost: 'transparent', danger: colors.danger }[
    variant
  ];
  const fg = { primary: colors.onPrimary, secondary: colors.text, ghost: colors.primary, danger: '#FFFFFF' }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      accessibilityLabel={title}
      disabled={inactive}
      style={(state) => [
        styles.base,
        {
          backgroundColor: variant === 'primary' && state.pressed ? colors.primaryPressed : bg,
          borderRadius: radius.md,
          minHeight: size === 'sm' ? 40 : TOUCH_TARGET,
          paddingHorizontal: size === 'sm' ? 12 : 20,
          opacity: inactive ? 0.55 : state.pressed && variant !== 'primary' ? 0.75 : 1,
          borderWidth: variant === 'secondary' ? StyleSheet.hairlineWidth : 0,
          borderColor: colors.border,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator color={fg} /> : icon}
        <Text variant="label" style={{ color: fg, fontSize: size === 'sm' ? 14 : 16 }}>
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

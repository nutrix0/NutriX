import { StyleSheet, View, type ViewProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation } from '@/theme/tokens';
import { AnimatedPressable, usePressScale } from './motion';

export interface CardProps extends ViewProps {
  onPress?: () => void;
  accessibilityLabel?: string;
  /**
   * - default: warm surface with a hairline
   * - soft: recessed (inside other surfaces)
   * - primary: forest tint (in-progress, positive)
   * - accent: brass tint (records, streaks)
   * - feature: dark forest-ink panel for the screen's hero; use `color="onInverse"` text inside
   */
  tone?: 'default' | 'soft' | 'primary' | 'accent' | 'feature';
}

export function Card({ onPress, style, tone = 'default', children, ...rest }: CardProps) {
  const { colors, radius, spacing } = useTheme();
  const press = usePressScale(0.985);
  const bg = {
    default: colors.surface,
    soft: colors.surfaceAlt,
    primary: colors.primarySoft,
    accent: colors.accentSoft,
    feature: colors.inverse,
  }[tone];
  const border = tone === 'default' ? colors.border : 'transparent';
  const base = [
    styles.card,
    tone === 'default' || tone === 'feature' ? elevation.card : null,
    {
      backgroundColor: bg,
      borderRadius: radius.lg,
      padding: tone === 'feature' ? spacing.xl : spacing.lg,
      borderColor: border,
    },
    style,
  ];
  if (onPress) {
    return (
      <AnimatedPressable
        accessibilityRole="button"
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[base, press.style]}
        {...rest}
      >
        {children}
      </AnimatedPressable>
    );
  }
  return (
    <View style={base} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ card: { borderWidth: StyleSheet.hairlineWidth, gap: 10 } });

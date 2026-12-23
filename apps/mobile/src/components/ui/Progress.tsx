import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useAnimatedFraction } from './motion';
import { useTheme } from '@/theme/ThemeProvider';

/** Thin progress bar; `value` 0–1. `onDark` for feature panels. */
export function ProgressBar({
  value,
  label,
  tone = 'primary',
  onDark,
}: {
  value: number;
  label: string;
  tone?: 'primary' | 'accent';
  onDark?: boolean;
}) {
  const { colors, radius } = useTheme();
  const v = Math.max(0, Math.min(1, value));
  const fraction = useAnimatedFraction(v);
  // Fills grow to their value on first show and on change (instantly with reduce motion).
  const fillStyle = useAnimatedStyle(() => ({ width: `${fraction.get() * 100}%` }));
  const fill = onDark ? colors.inverseAccent : tone === 'accent' ? colors.accentStrong : colors.primary;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
      style={{
        height: 6,
        borderRadius: radius.pill,
        backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : colors.surfaceAlt,
        overflow: 'hidden',
      }}
    >
      <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: fill }, fillStyle]} />
    </View>
  );
}

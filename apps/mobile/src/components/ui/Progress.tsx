import { View } from 'react-native';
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
      <View style={{ width: `${v * 100}%`, height: '100%', borderRadius: radius.pill, backgroundColor: fill }} />
    </View>
  );
}

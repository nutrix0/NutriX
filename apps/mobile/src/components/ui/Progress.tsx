import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/** Thin progress bar; `value` 0–1. */
export function ProgressBar({
  value,
  label,
  tone = 'primary',
}: {
  value: number;
  label: string;
  tone?: 'primary' | 'accent';
}) {
  const { colors, radius } = useTheme();
  const v = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}
    >
      <View
        style={{
          width: `${v * 100}%`,
          height: '100%',
          backgroundColor: tone === 'accent' ? colors.accent : colors.primary,
        }}
      />
    </View>
  );
}

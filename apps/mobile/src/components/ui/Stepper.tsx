import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { Text } from './Text';

export interface StepperProps {
  label: string;
  value: number | null;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  format?: (v: number) => string;
  /** Labels for screen readers, e.g. "Decrease weight". */
  decreaseLabel?: string;
  increaseLabel?: string;
}

const round = (v: number, step: number) => Math.round(v / step) * step;

/** Large −/+ control for gym use (sweaty hands, quick taps). */
export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  unit,
  format,
  decreaseLabel,
  increaseLabel,
}: StepperProps) {
  const { colors, radius } = useTheme();
  const current = value ?? 0;
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Number(round(v, step).toFixed(2)))));
  const empty = value === null;
  // An empty value reads as "not set" (muted dash), never as another button.
  const shown = empty ? '—' : format ? format(current) : String(current);
  const atMin = empty || current <= min;
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`${label}: ${shown}${unit ? ` ${unit}` : ''}`}
      accessibilityRole="adjustable"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(current + (e.nativeEvent.actionName === 'increment' ? step : -step))}
    >
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <View
        style={[styles.row, { borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={decreaseLabel ?? `− ${label}`}
          accessibilityState={{ disabled: atMin }}
          disabled={atMin}
          onPress={() => set(current - step)}
          style={({ pressed }) => [
            styles.btn,
            pressed && { backgroundColor: colors.surfaceAlt },
            atMin && { opacity: 0.35 },
          ]}
        >
          <Text variant="body" color="primary" style={styles.sign}>
            −
          </Text>
        </Pressable>
        <View style={styles.value}>
          <Text variant="title" heading={false} color={empty ? 'textMuted' : 'text'} style={styles.number}>
            {shown}
          </Text>
          {unit ? (
            <Text variant="caption" color="textMuted">
              {unit}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={increaseLabel ?? `+ ${label}`}
          onPress={() => set(current + step)}
          style={({ pressed }) => [styles.btn, pressed && { backgroundColor: colors.surfaceAlt }]}
        >
          <Text variant="body" color="primary" style={styles.sign}>
            +
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, minHeight: 60 },
  sign: { fontSize: 26, lineHeight: 30, fontWeight: '500' },
  number: { fontSize: 26, lineHeight: 30 },
  btn: { width: TOUCH_TARGET + 4, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, alignItems: 'center' },
});

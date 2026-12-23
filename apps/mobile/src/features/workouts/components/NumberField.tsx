import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  step: number;
  min?: number;
  max?: number;
  decimals?: boolean;
  disabled?: boolean;
}

const fmt = (v: number | null) => (v === null ? '' : String(Number(v.toFixed(2))));

/** −/+ buttons around a typeable number: quick taps for small changes, the keyboard for big jumps. */
export function NumberField({
  label,
  value,
  onChange,
  step,
  min = 0,
  max = 9999,
  decimals = false,
  disabled,
}: NumberFieldProps) {
  const { colors, radius, typography } = useTheme();
  // While typing, show the draft; otherwise always the committed value (so −/+ and outside changes show up).
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? fmt(value);

  const commit = (raw: string) => {
    setDraft(null);
    const cleaned = raw.replace(',', '.').trim();
    if (!cleaned) return onChange(null);
    const n = Number(cleaned);
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, decimals ? n : Math.round(n))));
  };
  const bump = (dir: 1 | -1) => {
    const base = value ?? 0;
    const next = Math.round((base + dir * step) / step) * step;
    onChange(Math.min(max, Math.max(min, Number(next.toFixed(2)))));
  };

  return (
    <View style={styles.wrap}>
      <Text variant="caption" color="textMuted" numberOfLines={1}>
        {label}
      </Text>
      <View
        style={[
          styles.row,
          {
            borderColor: colors.border,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} −${step}`}
          disabled={disabled}
          onPress={() => bump(-1)}
          hitSlop={4}
          style={({ pressed }) => [styles.btn, pressed && { backgroundColor: colors.surfaceAlt }]}
        >
          <Text variant="title" color="primary">
            −
          </Text>
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          editable={!disabled}
          value={text}
          onChangeText={setDraft}
          onBlur={() => {
            if (draft !== null) commit(draft);
          }}
          onSubmitEditing={() => {
            if (draft !== null) commit(draft);
          }}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          selectTextOnFocus
          maxLength={7}
          placeholder="–"
          placeholderTextColor={colors.textMuted}
          style={[typography.heading, styles.input, { color: colors.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} +${step}`}
          disabled={disabled}
          onPress={() => bump(1)}
          hitSlop={4}
          style={({ pressed }) => [styles.btn, pressed && { backgroundColor: colors.surfaceAlt }]}
        >
          <Text variant="title" color="primary">
            +
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 4, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, minHeight: 56 },
  btn: { width: 44, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, textAlign: 'center', paddingVertical: 8, minWidth: 0 },
});

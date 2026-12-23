import { useState, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { Text } from './Text';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string | undefined;
  helper?: string | undefined;
  /** Shown after the input, e.g. "kg". */
  suffix?: string;
  /** Adds a show/hide toggle (passwords). */
  revealable?: boolean;
  revealLabels?: { show: string; hide: string };
  ref?: Ref<React.ComponentRef<typeof TextInput>>;
}

export function TextField({
  label,
  error,
  helper,
  suffix,
  revealable,
  revealLabels,
  secureTextEntry,
  style,
  ref,
  ...rest
}: TextFieldProps) {
  const { colors, radius, typography } = useTheme();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text variant="label">{label}</Text>
      <View
        style={[
          styles.box,
          {
            borderColor: error ? colors.danger : focused ? colors.primary : colors.border,
            backgroundColor: colors.surface,
            borderRadius: radius.md,
          },
        ]}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? helper}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={revealable ? hidden : secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, typography.body, { color: colors.text }, style]}
          {...rest}
        />
        {suffix ? (
          <Text color="textMuted" style={styles.suffix}>
            {suffix}
          </Text>
        ) : null}
        {revealable ? (
          <Pressable accessibilityRole="button" onPress={() => setHidden((h) => !h)} style={styles.reveal} hitSlop={8}>
            <Text variant="label" color="primary">
              {hidden ? (revealLabels?.show ?? 'Show') : (revealLabels?.hide ?? 'Hide')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        <Text variant="caption" color="textMuted">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, minHeight: TOUCH_TARGET },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 10 },
  suffix: { paddingRight: 14 },
  reveal: { paddingHorizontal: 14, paddingVertical: 10 },
});

import { useState, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fontFamilyFor } from '@/theme/fonts';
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
  const { i18n } = useTranslation();
  const family = fontFamilyFor('body', i18n.language === 'hi' ? 'devanagari' : 'latin');
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <View
        style={[
          styles.box,
          {
            borderColor: error ? colors.danger : focused ? colors.primary : colors.border,
            borderWidth: focused || error ? 1.5 : 1,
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
          style={[styles.input, typography.body, { color: colors.text, fontFamily: family }, WEB_NO_OUTLINE, style]}
          {...rest}
        />
        {suffix ? (
          <Text color="textMuted" style={styles.suffix}>
            {suffix}
          </Text>
        ) : null}
        {revealable ? (
          <Pressable
            accessibilityRole="button"
            // "Show" alone is ambiguous to a screen reader: say what it shows.
            accessibilityLabel={`${hidden ? (revealLabels?.show ?? 'Show') : (revealLabels?.hide ?? 'Hide')}: ${label}`}
            onPress={() => setHidden((h) => !h)}
            style={styles.reveal}
            hitSlop={8}
          >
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

/** The border already shows focus; drop the browser's default outline on web. */
const WEB_NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH_TARGET + 4 },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 14, paddingVertical: 10 },
  suffix: { paddingRight: 14 },
  reveal: { paddingHorizontal: 14, paddingVertical: 10 },
});

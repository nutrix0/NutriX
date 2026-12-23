import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
  description?: string;
}

interface BaseProps<T extends string | number> {
  options: readonly ChipOption<T>[];
  label?: string;
  error?: string | undefined;
  /** Full-width rows with descriptions instead of compact chips. */
  layout?: 'wrap' | 'list';
}

type SingleProps<T extends string | number> = BaseProps<T> & {
  multiple?: false;
  value: T | undefined;
  onChange: (v: T) => void;
};
type MultiProps<T extends string | number> = BaseProps<T> & {
  multiple: true;
  value: readonly T[];
  onChange: (v: T[]) => void;
  /** A value that clears the others when picked (e.g. "none"). */
  exclusive?: T;
};

/** Single- or multi-select choices, accessible as radio buttons or checkboxes. */
export function Chips<T extends string | number>(props: SingleProps<T> | MultiProps<T>) {
  const { colors, radius, spacing } = useTheme();
  const selected = (v: T) => (props.multiple ? props.value.includes(v) : props.value === v);
  const toggle = (v: T) => {
    if (!props.multiple) {
      props.onChange(v);
      return;
    }
    const current = props.value;
    if (props.exclusive !== undefined && v === props.exclusive) {
      props.onChange(current.includes(v) ? [] : [v]);
      return;
    }
    const without = current.filter((x) => x !== props.exclusive);
    props.onChange(without.includes(v) ? without.filter((x) => x !== v) : [...without, v]);
  };
  const list = props.layout === 'list';
  return (
    <View style={{ gap: 8 }} accessibilityRole={props.multiple ? undefined : 'radiogroup'}>
      {props.label ? <Text variant="label">{props.label}</Text> : null}
      <View style={[list ? styles.list : styles.wrap, { gap: spacing.sm }]}>
        {props.options.map((o) => {
          const on = selected(o.value);
          return (
            <Pressable
              // 44 dp chips; the touch area reaches 48 dp (the gap between chips is 8 dp).
              hitSlop={2}
              key={String(o.value)}
              accessibilityRole={props.multiple ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.description ? `${o.label}. ${o.description}` : o.label}
              onPress={() => toggle(o.value)}
              style={({ pressed }) => [
                list ? styles.row : styles.chip,
                {
                  borderRadius: list ? radius.md : radius.pill,
                  borderColor: on ? colors.primary : colors.border,
                  backgroundColor: on ? (list ? colors.primarySoft : colors.primary) : colors.surface,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text variant="label" color={on ? (list ? 'primary' : 'onPrimary') : 'text'}>
                {o.label}
              </Text>
              {list && o.description ? (
                <Text variant="caption" color="textMuted">
                  {o.description}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {props.error ? (
        <Text variant="caption" color="danger">
          {props.error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  list: { flexDirection: 'column' },
  chip: { borderWidth: 1, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
  row: {
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 2,
    minHeight: 48,
    justifyContent: 'center',
  },
});

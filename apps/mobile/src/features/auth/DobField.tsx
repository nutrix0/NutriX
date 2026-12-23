import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text, TextField } from '@/components/ui';
import type { DobParts } from './validation';
import type { TextInputRef } from './inputRef';

/** Date of birth as three numeric fields (DD / MM / YYYY); focus moves on as each is filled. */
export function DobField({
  value,
  onChange,
  error,
  onSubmitEditing,
}: {
  value: DobParts;
  onChange: (v: DobParts) => void;
  error?: string | undefined;
  onSubmitEditing?: () => void;
}) {
  const { t } = useTranslation('auth');
  const month = useRef<TextInputRef>(null);
  const year = useRef<TextInputRef>(null);
  const digits = (s: string, n: number) => s.replace(/\D/g, '').slice(0, n);
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label">{t('register.dobLabel')}</Text>
      <View style={styles.row}>
        <View style={styles.small}>
          <TextField
            label={t('register.day')}
            value={value.day}
            placeholder={t('register.dayPlaceholder')}
            keyboardType="number-pad"
            maxLength={2}
            returnKeyType="next"
            autoComplete="birthdate-day"
            onChangeText={(s) => {
              const day = digits(s, 2);
              onChange({ ...value, day });
              if (day.length === 2) month.current?.focus();
            }}
            onSubmitEditing={() => month.current?.focus()}
          />
        </View>
        <View style={styles.small}>
          <TextField
            ref={month}
            label={t('register.month')}
            value={value.month}
            placeholder={t('register.monthPlaceholder')}
            keyboardType="number-pad"
            maxLength={2}
            returnKeyType="next"
            autoComplete="birthdate-month"
            onChangeText={(s) => {
              const m = digits(s, 2);
              onChange({ ...value, month: m });
              if (m.length === 2) year.current?.focus();
            }}
            onSubmitEditing={() => year.current?.focus()}
          />
        </View>
        <View style={styles.large}>
          <TextField
            ref={year}
            label={t('register.year')}
            value={value.year}
            placeholder={t('register.yearPlaceholder')}
            keyboardType="number-pad"
            maxLength={4}
            returnKeyType="next"
            autoComplete="birthdate-year"
            onChangeText={(s) => onChange({ ...value, year: digits(s, 4) })}
            onSubmitEditing={onSubmitEditing}
          />
        </View>
      </View>
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : (
        <Text variant="caption" color="textMuted">
          {t('register.dobHelper')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  small: { flex: 1 },
  large: { flex: 1.5 },
});

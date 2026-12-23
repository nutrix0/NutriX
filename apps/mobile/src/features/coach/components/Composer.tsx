import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';
import { Button } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export const MAX_MESSAGE_CHARS = 2000;

export function Composer({ disabled, onSend }: { disabled: boolean; onSend: (text: string) => void }) {
  const { t } = useTranslation('coach');
  const { colors, radius, typography } = useTheme();
  const [text, setText] = useState('');
  const canSend = !disabled && text.trim().length > 0;
  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText('');
  };
  return (
    <View style={styles.row}>
      <TextInput
        accessibilityLabel={t('chat.placeholder')}
        placeholder={t('chat.placeholder')}
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={setText}
        maxLength={MAX_MESSAGE_CHARS}
        multiline
        style={[
          styles.input,
          typography.body,
          { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.md },
        ]}
      />
      <Button title={t('chat.send')} onPress={submit} disabled={!canSend} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, borderWidth: 1.5, minHeight: 48, maxHeight: 140, paddingHorizontal: 12, paddingVertical: 10 },
});

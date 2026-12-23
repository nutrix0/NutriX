import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { announce } from '@/lib/announce';
import { errorMessage } from '@/api/query';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Text } from './Text';

export function Loading({ label }: { label?: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={label ?? t('states.loading')}>
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? <Text color="textMuted">{label}</Text> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const message = `${t('states.error')} ${errorMessage(error, t)}`;
  useEffect(() => announce(message), [message]);
  return (
    <View style={styles.center}>
      <Text variant="heading" align="center">
        {t('states.error')}
      </Text>
      <Text color="textMuted" align="center">
        {errorMessage(error, t)}
      </Text>
      {onRetry ? <Button title={t('actions.retry')} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.center}>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {body ? (
        <Text color="textMuted" align="center">
          {body}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
});

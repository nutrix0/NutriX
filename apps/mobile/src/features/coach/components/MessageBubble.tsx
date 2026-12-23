import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export interface BubbleProps {
  role: 'user' | 'assistant';
  content: string;
  /** Why the reply isn't a complete model answer (refused, cut short…). */
  note?: string | null;
  state?: 'sending' | 'failed' | 'streaming';
  /** Extra line under a failed message (error explanation). */
  failure?: string;
  onRetry?: () => void;
  onDiscard?: () => void;
}

export function MessageBubble({ role, content, note, state, failure, onRetry, onDiscard }: BubbleProps) {
  const { t } = useTranslation('coach');
  const { colors, radius, spacing } = useTheme();
  const mine = role === 'user';
  return (
    <View style={[styles.row, mine ? styles.right : styles.left]}>
      <View
        accessibilityLabel={`${mine ? '' : `${t('title')}: `}${content}`}
        style={[
          styles.bubble,
          {
            backgroundColor: mine ? colors.primary : colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.md,
            opacity: state === 'sending' ? 0.75 : 1,
          },
        ]}
      >
        <Text style={{ color: mine ? colors.onPrimary : colors.text }} selectable>
          {content}
        </Text>
        {note ? (
          <Text variant="caption" color="textMuted">
            {t(`chat.note.${note}`)}
          </Text>
        ) : null}
      </View>
      {state === 'sending' ? (
        <Text variant="caption" color="textMuted">
          {t('chat.sending')}
        </Text>
      ) : null}
      {state === 'failed' ? (
        <View style={styles.failed}>
          <Text variant="caption" color="danger">
            {t('chat.failed')}
            {failure ? ` · ${failure}` : ''}
          </Text>
          <View style={styles.failedActions}>
            {onRetry ? <Button size="sm" title={t('chat.retry')} onPress={onRetry} /> : null}
            {onDiscard ? <Button size="sm" variant="ghost" title={t('chat.discard')} onPress={onDiscard} /> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { maxWidth: '88%', gap: 4 },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubble: { borderWidth: StyleSheet.hairlineWidth, gap: 4 },
  failed: { gap: 4, alignItems: 'flex-end' },
  failedActions: { flexDirection: 'row', gap: 8 },
});

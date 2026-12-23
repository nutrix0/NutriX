import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';

/** A logged entry with a delete button (shared by the log screens). */
export function EntryRow({
  title,
  body,
  note,
  queued,
  deleteLabel,
  onDelete,
}: {
  title: string;
  body: string;
  note?: string | null;
  queued: 'pending' | 'failed' | null;
  deleteLabel?: string;
  onDelete?: () => void;
}) {
  const { t } = useTranslation('progress');
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <View style={styles.flex}>
        <Text variant="label">{title}</Text>
        <Text variant="caption">{body}</Text>
        {note ? (
          <Text variant="caption" color="textMuted">
            {note}
          </Text>
        ) : null}
        {queued ? (
          <Text variant="caption" color={queued === 'failed' ? 'danger' : 'textMuted'}>
            {queued === 'failed' ? t('sync.notSaved') : t('sync.queued')}
          </Text>
        ) : null}
      </View>
      {onDelete && deleteLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${deleteLabel}: ${title}`}
          onPress={onDelete}
          style={styles.delete}
        >
          <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1, gap: 2 },
  delete: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
});

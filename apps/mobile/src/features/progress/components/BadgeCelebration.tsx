import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from '@/components/ui';
import { useUserId } from '@/features/nutrition/sync';
import { useTheme } from '@/theme/ThemeProvider';
import { badgeIcon } from '../format';
import { useBadges } from '../queries';
import { progressOutbox, useProgressSyncStatus } from '../sync';

/**
 * Shows badges earned by a weigh-in/sleep/steps upload once, then clears them. Mounted once in the signed-in area.
 * (Badges earned by workouts and food logs show up on the Progress tab and in the inbox.)
 */
export function BadgeCelebration() {
  const { t } = useTranslation('progress');
  const { colors, radius } = useTheme();
  const userId = useUserId();
  const { celebrate } = useProgressSyncStatus();
  const badges = useBadges();
  const items = badges.data?.items.filter((b) => celebrate.includes(b.code)) ?? [];
  const visible = !!userId && items.length > 0;
  const close = () => {
    if (userId) void progressOutbox.celebrated(userId);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <Card tone="feature" style={styles.card}>
          <Text variant="overline" color="inverseAccent" align="center">
            {t('badges.newTitle', { count: items.length })}
          </Text>
          <Divider accent />
          {items.map((b) => (
            <View key={b.code} style={styles.row} accessible accessibilityLabel={`${b.title}. ${b.description}`}>
              <View style={[styles.icon, { borderRadius: radius.pill, backgroundColor: colors.inverseAccent }]}>
                <Ionicons name={badgeIcon(b.icon)} size={26} color={colors.inverse} />
              </View>
              <View style={styles.flex}>
                <Text variant="heading" color="onInverse">
                  {b.title}
                </Text>
                <Text variant="caption" color="onInverseMuted">
                  {b.description}
                </Text>
              </View>
            </View>
          ))}
          <Button title={t('badges.nice')} variant="accent" onPress={close} />
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, gap: 14 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  icon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});

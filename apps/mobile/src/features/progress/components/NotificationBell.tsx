import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { useUnreadCount } from '../queries';

/** Bell with an unread count; opens the inbox. */
export function NotificationBell() {
  const { t } = useTranslation('progress');
  const { colors } = useTheme();
  const unread = useUnreadCount();
  const count = unread.data?.unreadCount ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? t('notifications.bellUnread', { count }) : t('notifications.bell')}
      onPress={() => router.push('/notifications')}
      hitSlop={6}
      style={[styles.button, { borderColor: colors.border, backgroundColor: colors.surface }]}
    >
      <Ionicons name={count ? 'notifications' : 'notifications-outline'} size={22} color={colors.text} />
      {count ? (
        <View style={[styles.badge, { backgroundColor: colors.accentStrong, borderColor: colors.background }]}>
          <Text variant="caption" color="onAccent" style={styles.badgeText}>
            {count > 9 ? '9+' : String(count)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  badgeText: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
});

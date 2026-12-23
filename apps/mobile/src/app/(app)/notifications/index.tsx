import { Ionicons } from '@expo/vector-icons';
import { router, Stack, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, EmptyState, ErrorState, Loading, Screen, Text } from '@/components/ui';
import { routeForLink } from '@/features/progress/format';
import { useInbox, useMarkAllRead, useMarkRead } from '@/features/progress/queries';
import type { Notification } from '@/features/progress/types';
import { useTheme } from '@/theme/ThemeProvider';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<Notification['category'], IconName> = {
  workout_reminder: 'barbell-outline',
  meal_logging_reminder: 'restaurant-outline',
  water_reminder: 'water-outline',
  weekly_report: 'document-text-outline',
  achievements: 'trophy-outline',
  coach: 'chatbubble-ellipses-outline',
};

function when(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Inbox: newest first; opening one marks it read and goes to its screen. */
export default function NotificationsScreen() {
  const { t, i18n } = useTranslation('progress');
  const { colors, radius } = useTheme();
  const inbox = useInbox();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const items = inbox.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = inbox.data?.pages[0]?.unreadCount ?? 0;

  const open = (n: Notification) => {
    if (!n.read) markRead.mutate(n.id);
    const route = routeForLink(n.link);
    if (route) router.push(route as Href);
  };

  return (
    <Screen refreshing={inbox.isRefetching} onRefresh={() => void inbox.refetch()}>
      <Stack.Screen
        options={{
          title: t('notifications.title'),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('notifications.settings')}
              onPress={() => router.push('/settings/notifications')}
              hitSlop={12}
              style={styles.headerButton}
            >
              <Ionicons name="settings-outline" size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      {unread > 0 ? (
        <Button
          title={t('notifications.markAll')}
          variant="secondary"
          size="sm"
          loading={markAll.isPending}
          onPress={() => markAll.mutate()}
        />
      ) : null}
      {inbox.isPending ? (
        <Loading />
      ) : inbox.isError ? (
        <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title={t('notifications.title')} body={t('notifications.empty')} />
      ) : (
        items.map((n) => (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            accessibilityLabel={`${n.read ? '' : `${t('notifications.unread')}. `}${n.title}. ${n.body}`}
            onPress={() => open(n)}
            style={({ pressed }) => [
              styles.item,
              {
                borderRadius: radius.lg,
                borderColor: colors.border,
                backgroundColor: pressed ? colors.surfaceAlt : n.read ? colors.surface : colors.primarySoft,
              },
            ]}
          >
            <Ionicons name={ICONS[n.category]} size={22} color={n.read ? colors.textMuted : colors.primary} />
            <View style={styles.flex}>
              <View style={styles.between}>
                <Text variant="label" style={styles.flex}>
                  {n.title}
                </Text>
                {!n.read ? <View style={[styles.dot, { backgroundColor: colors.accentStrong }]} /> : null}
              </View>
              <Text variant="caption">{n.body}</Text>
              <Text variant="caption" color="textMuted">
                {when(n.createdAt, i18n.language)}
              </Text>
            </View>
          </Pressable>
        ))
      )}
      {inbox.hasNextPage ? (
        <Button
          title={t('notifications.loadMore')}
          variant="secondary"
          loading={inbox.isFetchingNextPage}
          onPress={() => void inbox.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerButton: { padding: 8 },
  item: { flexDirection: 'row', gap: 12, padding: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: 'flex-start' },
  flex: { flex: 1, gap: 2 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

import { Ionicons } from '@expo/vector-icons';
import { router, Stack, type Href } from 'expo-router';
import { memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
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
  support: 'chatbubbles-outline',
  announcements: 'megaphone-outline',
  offers: 'pricetag-outline',
};

function when(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** One inbox row (memoized: the list re-renders on every page load and read-state change). */
const InboxRow = memo(function InboxRow({
  n,
  onOpen,
  unreadLabel,
  lang,
}: {
  n: Notification;
  onOpen: (n: Notification) => void;
  unreadLabel: string;
  lang: string;
}) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${n.read ? '' : `${unreadLabel}. `}${n.title}. ${n.body}`}
      onPress={() => onOpen(n)}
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
          {when(n.createdAt, lang)}
        </Text>
      </View>
    </Pressable>
  );
});

/**
 * Inbox: newest first; opening one marks it read and goes to its screen. A virtualized list (the inbox grows by
 * 20 a page, for months), loading the next page as the end comes into view.
 */
export default function NotificationsScreen() {
  const { t, i18n } = useTranslation('progress');
  const { colors, spacing } = useTheme();
  const inbox = useInbox();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const items = inbox.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = inbox.data?.pages[0]?.unreadCount ?? 0;
  const { mutate: markOne } = markRead;

  const open = useCallback(
    (n: Notification) => {
      if (!n.read) markOne(n.id);
      const route = routeForLink(n.link);
      if (route) router.push(route as Href);
    },
    [markOne],
  );
  const loadMore = () => {
    if (inbox.hasNextPage && !inbox.isFetchingNextPage) void inbox.fetchNextPage();
  };

  const header = (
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
  );

  if (inbox.isPending || inbox.isError) {
    return (
      <Screen>
        {header}
        {inbox.isPending ? <Loading /> : <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />}
      </Screen>
    );
  }

  return (
    <Screen scroll={false} padded={false}>
      {header}
      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        renderItem={({ item }) => (
          <InboxRow n={item} onOpen={open} unreadLabel={t('notifications.unread')} lang={i18n.language} />
        )}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
        refreshing={inbox.isRefetching && !inbox.isFetchingNextPage}
        onRefresh={() => void inbox.refetch()}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        initialNumToRender={8}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          unread > 0 ? (
            <Button
              title={t('notifications.markAll')}
              variant="secondary"
              size="sm"
              loading={markAll.isPending}
              onPress={() => markAll.mutate()}
            />
          ) : undefined
        }
        ListEmptyComponent={<EmptyState title={t('notifications.title')} body={t('notifications.empty')} />}
        ListFooterComponent={
          inbox.hasNextPage ? (
            // Also a button, for keyboard and switch users who can't "scroll to the end".
            <Button
              title={t('notifications.loadMore')}
              variant="secondary"
              loading={inbox.isFetchingNextPage}
              onPress={loadMore}
            />
          ) : undefined
        }
      />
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

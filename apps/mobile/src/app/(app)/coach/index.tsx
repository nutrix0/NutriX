import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { Button, Card, EmptyState, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { useAiStatus } from '@/features/ai/status';
import { useConversations, useCreateConversation, useDeleteConversation } from '@/features/coach/queries';
import { confirm } from '@/features/workouts/confirm';

/** Coach chats, newest first. */
export default function CoachListScreen() {
  const { t, i18n } = useTranslation(['coach', 'common']);
  const ai = useAiStatus();
  const list = useConversations();
  const create = useCreateConversation();
  const remove = useDeleteConversation();

  const start = () =>
    create.mutate(undefined, {
      onSuccess: (c) => router.push({ pathname: '/coach/[id]', params: { id: c.id } }),
    });
  const onDelete = async (id: string) => {
    const ok = await confirm({
      title: t('list.deleteConfirmTitle'),
      body: t('list.deleteConfirmBody'),
      confirmLabel: t('list.delete'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (ok) remove.mutate(id);
  };

  const header = <Stack.Screen options={{ title: t('list.title') }} />;
  if (!ai.isPending && !ai.enabled) {
    return (
      <Screen>
        {header}
        <Notice tone="info" title={t('errors.unavailable.title')}>
          {t('errors.unavailable.body')}
        </Notice>
      </Screen>
    );
  }
  if (list.isPending || ai.isPending)
    return (
      <Screen>
        {header}
        <Loading />
      </Screen>
    );
  if (list.isError)
    return (
      <Screen>
        {header}
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </Screen>
    );

  const items = list.data.pages.flatMap((p) => p.items);
  const dateFmt = (iso: string) =>
    new Date(iso).toLocaleDateString(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });

  return (
    <Screen
      scroll={false}
      footer={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title={t('list.new')} onPress={start} loading={create.isPending} style={{ flex: 1 }} />
          <Button title={t('list.proposals')} variant="secondary" onPress={() => router.push('/coach/proposals')} />
        </View>
      }
    >
      {header}
      <FlatList
        data={items}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ gap: 12, flexGrow: 1 }}
        refreshing={list.isRefetching}
        onRefresh={() => void list.refetch()}
        onEndReached={() => list.hasNextPage && void list.fetchNextPage()}
        ListEmptyComponent={<EmptyState title={t('list.emptyTitle')} body={t('list.emptyBody')} />}
        renderItem={({ item }) => (
          <Card
            onPress={() => router.push({ pathname: '/coach/[id]', params: { id: item.id } })}
            accessibilityLabel={item.title ?? t('list.untitled')}
          >
            <Text variant="label" numberOfLines={2}>
              {item.title ?? t('list.untitled')}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="caption" color="textMuted">
                {t('list.messages', { count: item.messageCount })} · {dateFmt(item.lastMessageAt)}
              </Text>
              <Button size="sm" variant="ghost" title={t('list.delete')} onPress={() => void onDelete(item.id)} />
            </View>
          </Card>
        )}
      />
    </Screen>
  );
}

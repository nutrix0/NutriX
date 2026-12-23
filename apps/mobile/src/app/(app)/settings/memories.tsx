import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, EmptyState, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { useDeleteMemory, useMemories } from '@/features/coach/queries';
import { confirm } from '@/features/workouts/confirm';

/** What the coach remembers (only with the ai_memory consent); forget one or everything. */
export default function MemoriesScreen() {
  const { t } = useTranslation(['coach', 'common']);
  const q = useMemories();
  const del = useDeleteMemory();
  const header = <Stack.Screen options={{ title: t('memories.title') }} />;
  if (q.isPending)
    return (
      <Screen>
        {header}
        <Loading />
      </Screen>
    );
  if (q.isError)
    return (
      <Screen>
        {header}
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </Screen>
    );

  const forgetAll = async () => {
    const ok = await confirm({
      title: t('memories.deleteAllTitle'),
      body: t('memories.deleteAllBody'),
      confirmLabel: t('memories.deleteAll'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (ok) del.mutate('all');
  };

  return (
    <Screen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      footer={
        q.data.items.length > 0 ? (
          <Button
            title={t('memories.deleteAll')}
            variant="danger"
            onPress={() => void forgetAll()}
            loading={del.isPending && del.variables === 'all'}
          />
        ) : undefined
      }
    >
      {header}
      <Text color="textMuted">{t('memories.intro')}</Text>
      {!q.data.enabled ? <Notice tone="info">{t('memories.off')}</Notice> : null}
      {q.data.items.length === 0 ? <EmptyState title={t('memories.title')} body={t('memories.empty')} /> : null}
      {q.data.items.map((m) => (
        <Card key={m.id}>
          <Text variant="caption" color="textMuted">
            {t(`memories.kind.${m.kind}`)}
          </Text>
          <Text>{m.fact}</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <Button
              size="sm"
              variant="ghost"
              title={t('memories.delete')}
              onPress={() => del.mutate(m.id)}
              loading={del.isPending && del.variables === m.id}
            />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

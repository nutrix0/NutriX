import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { Button, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { aiErrorView } from '@/features/ai/errors';
import { formatReset } from '@/features/ai/format';
import { lowQuota } from '@/features/coach/chatState';
import { Composer } from '@/features/coach/components/Composer';
import { MessageBubble } from '@/features/coach/components/MessageBubble';
import { ProposalCard } from '@/features/coach/components/ProposalCard';
import { SafetyReply } from '@/features/coach/components/SafetyReply';
import { ToolActivity } from '@/features/coach/components/ToolActivity';
import { mergeWithPending } from '@/features/coach/pending';
import { useMessages, useProposals } from '@/features/coach/queries';
import type { CoachMessage, CoachProposal } from '@/features/coach/types';
import { useCoachChat } from '@/features/coach/useCoachChat';

type Row =
  | { key: string; kind: 'streaming' }
  | {
      key: string;
      kind: 'pending';
      clientMessageId: string;
      content: string;
      status: 'sending' | 'failed';
      errorKind?: string;
    }
  | { key: string; kind: 'message'; message: CoachMessage };

export default function CoachChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation(['coach', 'common']);
  const messages = useMessages(id);
  const proposals = useProposals();
  const chat = useCoachChat(id);

  const proposalsById = useMemo(() => {
    const map = new Map<string, CoachProposal>();
    for (const p of proposals.data ?? []) map.set(p.id, p);
    return map;
  }, [proposals.data]);

  const server = useMemo(() => messages.data?.pages.flatMap((p) => p.items) ?? [], [messages.data]);
  const rows = useMemo<Row[]>(() => {
    const merged = mergeWithPending(server, chat.pending);
    const out: Row[] = [];
    if (chat.streaming) out.push({ key: 'streaming', kind: 'streaming' });
    for (const p of [...merged.pending].reverse()) {
      out.push({
        key: `p-${p.clientMessageId}`,
        kind: 'pending',
        clientMessageId: p.clientMessageId,
        content: p.content,
        status: p.status,
        ...(p.errorKind ? { errorKind: p.errorKind } : {}),
      });
    }
    for (const m of merged.server) out.push({ key: m.id, kind: 'message', message: m });
    return out;
  }, [server, chat.pending, chat.streaming]);

  const header = <Stack.Screen options={{ title: t('chat.title') }} />;
  if (messages.isPending)
    return (
      <Screen>
        {header}
        <Loading />
      </Screen>
    );
  if (messages.isError) {
    return (
      <Screen>
        {header}
        <ErrorState error={messages.error} onRetry={() => void messages.refetch()} />
      </Screen>
    );
  }

  const error = chat.lastError ? aiErrorView(chat.lastError) : null;
  const quota = lowQuota(chat.quota);
  const lang = i18n.language;

  const renderRow = ({ item }: { item: Row }) => {
    if (item.kind === 'streaming' && chat.streaming) {
      const s = chat.streaming;
      return (
        <View style={{ gap: 8 }}>
          {s.text ? <MessageBubble role="assistant" content={s.text} state="streaming" /> : null}
          {!s.text || s.tool ? <ToolActivity tool={s.tool?.name ?? null} /> : null}
          {s.proposals.map((p) => (
            <ProposalCard key={p.id} proposal={proposalsById.get(p.id) ?? p} />
          ))}
        </View>
      );
    }
    if (item.kind === 'pending') {
      return (
        <MessageBubble
          role="user"
          content={item.content}
          state={item.status}
          failure={item.errorKind ? t(`errors.${item.errorKind}.title`) : undefined}
          onRetry={item.status === 'failed' && !chat.busy ? () => chat.retry(item.clientMessageId) : undefined}
          onDiscard={item.status === 'failed' ? () => void chat.discard(item.clientMessageId) : undefined}
        />
      );
    }
    if (item.kind !== 'message') return null;
    const m = item.message;
    if (m.role === 'assistant' && m.safety) return <SafetyReply content={m.content} category={m.safety.category} />;
    return (
      <View style={{ gap: 8 }}>
        <MessageBubble
          role={m.role}
          content={m.content}
          note={m.role === 'assistant' ? m.note : null}
          state={m.role === 'user' && m.status === 'failed' ? 'failed' : undefined}
        />
        {m.proposalIds.map((pid) => {
          const p = proposalsById.get(pid);
          return p ? <ProposalCard key={pid} proposal={p} /> : null;
        })}
      </View>
    );
  };

  return (
    <Screen
      scroll={false}
      footer={
        <View style={{ gap: 8 }}>
          {error && error.kind !== 'network' && error.kind !== 'other' ? (
            <Notice tone="warning" title={t(`errors.${error.kind}.title`)}>
              {error.kind === 'quota' && error.resetAt
                ? t('errors.quota.bodyAt', { time: formatReset(error.resetAt, lang) })
                : error.kind === 'unavailable' && error.retryAfterSec
                  ? t('errors.unavailable.bodyAt', {
                      time: formatReset(new Date(chat.lastErrorAt + error.retryAfterSec * 1000).toISOString(), lang),
                    })
                  : t(`errors.${error.kind}.body`)}
            </Notice>
          ) : null}
          {error?.kind === 'consent' ? (
            <Button
              title={t('errors.consent.action')}
              variant="secondary"
              onPress={() => router.push('/settings/privacy')}
            />
          ) : null}
          {quota ? (
            <Text variant="caption" color="textMuted">
              {t('chat.quotaLow', { count: quota.remaining, time: formatReset(quota.resetAt, lang) })}
            </Text>
          ) : null}
          <Composer disabled={chat.busy} onSend={chat.send} />
        </View>
      }
    >
      {header}
      <FlatList
        inverted
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={renderRow}
        contentContainerStyle={{ gap: 12, paddingVertical: 8 }}
        onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && void messages.fetchNextPage()}
        ListFooterComponent={
          messages.hasNextPage ? (
            <Button
              size="sm"
              variant="ghost"
              title={t('chat.loadOlder')}
              loading={messages.isFetchingNextPage}
              onPress={() => void messages.fetchNextPage()}
            />
          ) : rows.length === 0 ? undefined : (
            <Text variant="caption" color="textMuted" align="center">
              {t('chat.disclaimer')}
            </Text>
          )
        }
        ListEmptyComponent={
          <View style={{ gap: 8, padding: 8, transform: [{ scaleY: -1 }] }}>
            <Text variant="heading">{t('chat.introTitle')}</Text>
            <Text color="textMuted">{t('chat.introBody')}</Text>
            <Text variant="caption" color="textMuted">
              {t('chat.disclaimer')}
            </Text>
          </View>
        }
      />
    </Screen>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { aiErrorView } from '@/features/ai/errors';
import { queryClient } from '@/api/query';
import { aiKeys } from '@/features/ai/status';
import { ulid } from '@/lib/ulid';
import { applyStreamEvent, type StreamingReply } from './chatState';
import { pendingStore, type PendingMessage } from './pending';
import { addReplyToCache } from './queries';
import { sendMessage } from './send';
import type { CoachQuota } from './types';

/** Sending, streaming and retrying messages in one conversation. */
export function useCoachChat(conversationId: string) {
  const { state } = useAuth();
  const userId = state.status === 'signedIn' ? state.user.id : 'anon';
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [streaming, setStreaming] = useState<StreamingReply | null>(null);
  const [quota, setQuota] = useState<CoachQuota | null>(null);
  const [lastError, setLastError] = useState<unknown>(null);
  /** When the last error happened (to turn Retry-After seconds into a clock time). */
  const [lastErrorAt, setLastErrorAt] = useState<number>(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    void pendingStore.list(userId, conversationId).then((list) => {
      // Anything still "sending" belongs to a send that died with the app: offer a retry.
      if (alive)
        setPending(list.map((m) => (m.status === 'sending' ? { ...m, status: 'failed', errorKind: 'network' } : m)));
    });
    return () => {
      alive = false;
      abort.current?.abort();
    };
  }, [userId, conversationId]);

  const run = useCallback(
    async (msg: PendingMessage) => {
      const sending: PendingMessage = { ...msg, status: 'sending' };
      delete sending.errorKind;
      setPending(await pendingStore.upsert(userId, conversationId, sending));
      setLastError(null);
      const controller = new AbortController();
      abort.current = controller;
      let current: StreamingReply = { clientMessageId: msg.clientMessageId, text: '', tool: null, proposals: [] };
      setStreaming(current);
      try {
        const reply = await sendMessage({
          conversationId,
          clientMessageId: msg.clientMessageId,
          idempotencyKey: msg.idempotencyKey,
          content: msg.content,
          signal: controller.signal,
          onEvent: (e) => {
            current = applyStreamEvent(current, e);
            setStreaming(current);
          },
        });
        addReplyToCache(conversationId, reply);
        if (reply.quota) setQuota(reply.quota);
        setPending(await pendingStore.remove(userId, conversationId, msg.clientMessageId));
      } catch (err) {
        if (controller.signal.aborted) return;
        const view = aiErrorView(err);
        setLastError(err);
        setLastErrorAt(Date.now());
        if (view.kind === 'unavailable' || view.kind === 'quota')
          void queryClient.invalidateQueries({ queryKey: aiKeys.status });
        setPending(
          await pendingStore.upsert(userId, conversationId, { ...msg, status: 'failed', errorKind: view.kind }),
        );
      } finally {
        if (abort.current === controller) abort.current = null;
        setStreaming(null);
      }
    },
    [userId, conversationId],
  );

  const send = useCallback(
    (content: string) => {
      const text = content.trim();
      if (!text || abort.current) return;
      const id = ulid();
      void run({
        clientMessageId: id,
        idempotencyKey: `coach-${id}`,
        content: text,
        createdAt: new Date().toISOString(),
        status: 'sending',
      });
    },
    [run],
  );

  /** Resends with the same ids, so the server replays rather than answering twice. */
  const retry = useCallback(
    (clientMessageId: string) => {
      const msg = pending.find((m) => m.clientMessageId === clientMessageId);
      if (msg && !abort.current) void run(msg);
    },
    [pending, run],
  );

  const discard = useCallback(
    async (clientMessageId: string) => setPending(await pendingStore.remove(userId, conversationId, clientMessageId)),
    [userId, conversationId],
  );

  return { pending, streaming, quota, lastError, lastErrorAt, send, retry, discard, busy: streaming !== null };
}

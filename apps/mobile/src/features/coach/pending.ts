import { storage } from '@/lib/storage';

/**
 * A message the user sent that hasn't got its stored reply yet. Kept on the phone so a retry —
 * even after the app was closed — reuses the same clientMessageId and Idempotency-Key, and the
 * server replays the reply instead of answering (and charging) twice.
 */
export interface PendingMessage {
  clientMessageId: string;
  idempotencyKey: string;
  content: string;
  createdAt: string;
  status: 'sending' | 'failed';
  /** aiErrorView kind of the last failure. */
  errorKind?: string;
}

const keyOf = (userId: string, conversationId: string) => `nutrix.coach.pending.${userId}.${conversationId}`;

export const pendingStore = {
  async list(userId: string, conversationId: string): Promise<PendingMessage[]> {
    return (await storage.get<PendingMessage[]>(keyOf(userId, conversationId))) ?? [];
  },
  async upsert(userId: string, conversationId: string, msg: PendingMessage): Promise<PendingMessage[]> {
    const list = (await this.list(userId, conversationId)).filter((m) => m.clientMessageId !== msg.clientMessageId);
    const next = [...list, msg];
    await storage.set(keyOf(userId, conversationId), next);
    return next;
  },
  async remove(userId: string, conversationId: string, clientMessageId: string): Promise<PendingMessage[]> {
    const next = (await this.list(userId, conversationId)).filter((m) => m.clientMessageId !== clientMessageId);
    if (next.length) await storage.set(keyOf(userId, conversationId), next);
    else await storage.remove(keyOf(userId, conversationId));
    return next;
  },
  async clear(userId: string, conversationId: string): Promise<void> {
    await storage.remove(keyOf(userId, conversationId));
  },
};

/** Messages from the server plus local pending ones, without duplicates (server copy wins). */
export function mergeWithPending<T extends { clientMessageId: string | null }>(
  server: readonly T[],
  pending: readonly PendingMessage[],
): { server: readonly T[]; pending: PendingMessage[] } {
  const known = new Set(server.map((m) => m.clientMessageId).filter(Boolean));
  return { server, pending: pending.filter((p) => !known.has(p.clientMessageId)) };
}

import { applyStreamEvent, lowQuota, type StreamingReply } from '../chatState';
import { mergeWithPending, type PendingMessage } from '../pending';
import type { CoachProposal, CoachReply } from '../types';

const start: StreamingReply = { clientMessageId: 'c1', text: '', tool: null, proposals: [] };
const proposal = (id: string) => ({ id, kind: 'meal_swap', status: 'pending' }) as unknown as CoachProposal;

describe('applyStreamEvent', () => {
  it('appends deltas, tracks tool activity and dedupes proposals', () => {
    let s = applyStreamEvent(start, { type: 'tool', id: 't', name: 'get_today', ok: true });
    expect(s.tool).toEqual({ name: 'get_today', ok: true });
    s = applyStreamEvent(s, { type: 'delta', text: 'Aaj ' });
    s = applyStreamEvent(s, { type: 'delta', text: 'halka' });
    expect(s).toMatchObject({ text: 'Aaj halka', tool: null });
    s = applyStreamEvent(s, { type: 'proposal', proposal: proposal('p1') });
    s = applyStreamEvent(s, { type: 'proposal', proposal: proposal('p1') });
    expect(s.proposals).toHaveLength(1);
  });

  it('replaces the streamed text with the stored reply on done', () => {
    const s = applyStreamEvent(
      { ...start, text: 'partial…' },
      {
        type: 'done',
        reply: { message: { content: 'Stored reply' }, proposals: [proposal('p2')] } as unknown as CoachReply,
      },
    );
    expect(s.text).toBe('Stored reply');
    expect(s.proposals.map((p) => p.id)).toEqual(['p2']);
  });
});

describe('lowQuota', () => {
  const q = (remaining: number, limit = 10) =>
    ({ feature: 'coach_chat', period: 'day', limit, used: limit - remaining, remaining, resetAt: 'x' }) as const;
  it('only reports an allowance that is running low', () => {
    expect(lowQuota(q(9))).toBeNull();
    expect(lowQuota(q(3))).not.toBeNull();
    expect(lowQuota(q(81, 400))).toBeNull();
    expect(lowQuota(q(80, 400))).not.toBeNull();
    expect(lowQuota(null)).toBeNull();
  });
});

describe('mergeWithPending', () => {
  it('hides pending messages the server already has', () => {
    const pending: PendingMessage[] = [
      { clientMessageId: 'c1', idempotencyKey: 'k1', content: 'a', createdAt: 'x', status: 'failed' },
      { clientMessageId: 'c2', idempotencyKey: 'k2', content: 'b', createdAt: 'x', status: 'sending' },
    ];
    const out = mergeWithPending([{ clientMessageId: 'c1' }, { clientMessageId: null }], pending);
    expect(out.pending.map((p) => p.clientMessageId)).toEqual(['c2']);
  });
});

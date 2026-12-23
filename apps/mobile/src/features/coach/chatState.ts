import type { CoachProposal, CoachQuota, CoachStreamEvent } from './types';

/** The reply being streamed right now (one at a time per conversation). */
export interface StreamingReply {
  clientMessageId: string;
  text: string;
  /** Latest tool activity, shown as "Checking your plan…". */
  tool: { name: string; ok: boolean } | null;
  proposals: CoachProposal[];
}

/** Applies one stream event to the in-progress reply (pure; tested). */
export function applyStreamEvent(s: StreamingReply, e: CoachStreamEvent): StreamingReply {
  switch (e.type) {
    case 'delta':
      return { ...s, text: s.text + e.text, tool: null };
    case 'tool':
      return { ...s, tool: { name: e.name, ok: e.ok } };
    case 'proposal':
      return s.proposals.some((p) => p.id === e.proposal.id) ? s : { ...s, proposals: [...s.proposals, e.proposal] };
    case 'done':
      // The stored reply replaces the streamed text (it differs after a refusal).
      return { ...s, text: e.reply.message.content, tool: null, proposals: e.reply.proposals };
    case 'error':
      return { ...s, tool: null };
  }
}

/** Remaining allowance worth mentioning (only when it's getting low). */
export function lowQuota(q: CoachQuota | null | undefined): CoachQuota | null {
  if (!q) return null;
  return q.remaining <= Math.max(3, Math.ceil(q.limit * 0.2)) ? q : null;
}

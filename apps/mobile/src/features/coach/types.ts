import type { Schemas } from '@nutrix/api';

export type CoachConversation = Schemas['CoachConversation'];
export type CoachMessage = Schemas['CoachMessage'];
export type CoachReply = Schemas['CoachReply'];
export type CoachProposal = Schemas['CoachProposal'];
export type CoachMemory = Schemas['CoachMemory'];
export type CoachQuota = NonNullable<CoachReply['quota']>;

/** Events of the message stream (see POST /v1/coach/conversations/{id}/messages). */
export type CoachStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'tool'; id: string; name: string; ok: boolean }
  | { type: 'proposal'; proposal: CoachProposal }
  | { type: 'done'; reply: CoachReply }
  | { type: 'error'; code: string; reason: string | null; detail: string | null; retryable: boolean };

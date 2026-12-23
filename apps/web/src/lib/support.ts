import type { Schemas } from '@nutrix/api';

export type SupportTicket = Schemas['SupportTicket'];
export type TicketCategory = SupportTicket['category'];
export type TicketStatus = SupportTicket['status'];

export const TICKET_CATEGORIES: readonly TicketCategory[] = [
  'account',
  'billing',
  'workouts',
  'nutrition',
  'bug',
  'feature_request',
  'privacy',
  'other',
];

/** The API's limits (it checks again). */
export const SUPPORT_LIMITS = { subjectMin: 3, subjectMax: 200, messageMax: 5000, feedbackMax: 2000 } as const;

export type SupportErrorKey =
  | 'subjectShort'
  | 'subjectLong'
  | 'categoryRequired'
  | 'messageRequired'
  | 'messageLong'
  | 'feedbackLong'
  | 'ratingRequired';

export const isCategory = (v: string): v is TicketCategory => (TICKET_CATEGORIES as readonly string[]).includes(v);

export function validateTicket(input: {
  subject: string;
  category: string;
  message: string;
}): Partial<Record<'subject' | 'category' | 'message', SupportErrorKey>> {
  const out: Partial<Record<'subject' | 'category' | 'message', SupportErrorKey>> = {};
  const subject = input.subject.trim();
  if (subject.length < SUPPORT_LIMITS.subjectMin) out.subject = 'subjectShort';
  else if (subject.length > SUPPORT_LIMITS.subjectMax) out.subject = 'subjectLong';
  if (!isCategory(input.category)) out.category = 'categoryRequired';
  const message = input.message.trim();
  if (!message) out.message = 'messageRequired';
  else if (message.length > SUPPORT_LIMITS.messageMax) out.message = 'messageLong';
  return out;
}

export function validateReply(message: string): SupportErrorKey | null {
  const m = message.trim();
  if (!m) return 'messageRequired';
  return m.length > SUPPORT_LIMITS.messageMax ? 'messageLong' : null;
}

/** A 1–5 rating from a form value, or null. */
export function parseRating(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

export const canReply = (status: TicketStatus) => status !== 'closed';

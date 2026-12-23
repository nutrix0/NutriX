import type { Schemas } from '@/api/client';

export type SupportTicket = Schemas['SupportTicket'];
export type TicketCategory = SupportTicket['category'];
export type TicketStatus = SupportTicket['status'];

/** Ticket categories, in the order the form offers them. */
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

/** Limits shared with the API (subject 3–200, message 1–5000, feedback message ≤ 2000). */
export const LIMITS = { subjectMin: 3, subjectMax: 200, messageMax: 5000, feedbackMax: 2000 } as const;

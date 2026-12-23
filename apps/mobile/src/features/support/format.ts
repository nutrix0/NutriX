import type { TicketStatus } from './types';

/** Pill colour for a ticket status: "waiting for you" stands out, finished ones recede. */
export function statusTone(status: TicketStatus): 'primary' | 'accent' | 'neutral' {
  if (status === 'pending_user') return 'accent';
  if (status === 'open') return 'primary';
  return 'neutral';
}

/** Whether the person can still reply (closed tickets need a new request). */
export const canReply = (status: TicketStatus) => status !== 'closed';

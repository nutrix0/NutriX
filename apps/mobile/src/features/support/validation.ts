import { LIMITS, type TicketCategory } from './types';

export type TicketField = 'subject' | 'category' | 'message';
export type TicketErrorKey = 'subjectShort' | 'subjectLong' | 'categoryRequired' | 'messageRequired' | 'messageLong';

/** Client-side checks for a new ticket (the API checks again). Returns message keys in the `support` namespace. */
export function validateTicket(input: {
  subject: string;
  category: TicketCategory | undefined;
  message: string;
}): Partial<Record<TicketField, TicketErrorKey>> {
  const errors: Partial<Record<TicketField, TicketErrorKey>> = {};
  const subject = input.subject.trim();
  if (subject.length < LIMITS.subjectMin) errors.subject = 'subjectShort';
  else if (subject.length > LIMITS.subjectMax) errors.subject = 'subjectLong';
  if (!input.category) errors.category = 'categoryRequired';
  const message = input.message.trim();
  if (!message) errors.message = 'messageRequired';
  else if (message.length > LIMITS.messageMax) errors.message = 'messageLong';
  return errors;
}

/** A reply: non-empty and within the API's limit. */
export function validateReply(message: string): TicketErrorKey | null {
  const m = message.trim();
  if (!m) return 'messageRequired';
  if (m.length > LIMITS.messageMax) return 'messageLong';
  return null;
}

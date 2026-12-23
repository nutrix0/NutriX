'use server';

import { adminAction } from '@/lib/action';
import { str, type ActionResult } from '@/lib/action-result';

const STATUSES = ['open', 'pending_user', 'resolved', 'closed'] as const;
type TicketStatus = (typeof STATUSES)[number];
const at = (id: string) => [`/support/${id}`, '/support'];

export async function assignTicket(id: string, assigneeId: string | null): Promise<ActionResult> {
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/support/tickets/{id}/assign', { params: { path: { id } }, body: { assigneeId } })
        .then(() => {}),
    {
      revalidate: at(id),
      message: assigneeId ? 'Assigned.' : 'Unassigned.',
    },
  );
}

export async function replyTicket(id: string, form: FormData): Promise<ActionResult> {
  const body = str(form, 'body');
  if (!body) return { status: 'error', message: 'Write a message first.', fields: { body: 'Required' } };
  const internal = form.get('internal') === 'on';
  const s = str(form, 'status');
  const status = (STATUSES as readonly string[]).includes(s) ? (s as TicketStatus) : undefined;
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/support/tickets/{id}/messages', {
          params: { path: { id } },
          body: { body, internal, ...(status ? { status } : {}) },
        })
        .then(() => {}),
    {
      revalidate: at(id),
      message: internal
        ? 'Internal note added (the person can’t see it).'
        : 'Reply sent. They get an in-app notification.',
    },
  );
}

export async function setTicketStatus(id: string, form: FormData): Promise<ActionResult> {
  const s = str(form, 'status');
  if (!(STATUSES as readonly string[]).includes(s)) return { status: 'error', message: 'Pick a status.' };
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/support/tickets/{id}/status', {
          params: { path: { id } },
          body: { status: s as TicketStatus },
        })
        .then(() => {}),
    { revalidate: at(id), message: 'Status updated.' },
  );
}

'use server';

import { adminAction } from '@/lib/action';
import { reasonOf, str, type ActionResult } from '@/lib/action-result';

const ROLES = ['support', 'content_manager', 'analyst', 'admin', 'super_admin'] as const;

export async function inviteStaff(form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  const email = str(form, 'email').toLowerCase();
  const role = str(form, 'role') as (typeof ROLES)[number];
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return { status: 'error', message: 'Enter an email address.', fields: { email: 'Invalid' } };
  if (!ROLES.includes(role)) return { status: 'error', message: 'Pick a role.', fields: { role: 'Required' } };
  return adminAction(
    async (api) => {
      const res = await api.POST('/v1/admin/staff/invites', { body: { email, role, reason } });
      return {
        message: `Invitation emailed to ${res.data?.email}. The link works for 72 hours${res.data?.accountExists ? ' (they already have a NutriX account)' : ''}.`,
      };
    },
    { revalidate: ['/staff'] },
  );
}

export async function cancelInvite(id: string): Promise<ActionResult> {
  return adminAction((api) => api.DELETE('/v1/admin/staff/invites/{id}', { params: { path: { id } } }).then(() => {}), {
    revalidate: ['/staff'],
    message: 'Invitation cancelled.',
  });
}

export async function revokeStaff(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(
    (api) => api.DELETE('/v1/admin/staff/{id}', { params: { path: { id } }, body: { reason } }).then(() => {}),
    {
      revalidate: ['/staff'],
      message: 'Staff access removed. They’re a regular user now and were signed out.',
    },
  );
}

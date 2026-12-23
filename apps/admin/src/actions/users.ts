'use server';

import { adminAction } from '@/lib/action';
import { reasonOf, str, type ActionResult } from '@/lib/action-result';

const ROLES = ['user', 'support', 'content_manager', 'analyst', 'admin', 'super_admin'] as const;
type Role = (typeof ROLES)[number];
const at = (id: string) => [`/users/${id}`, '/users'];

export async function revealUser(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(async (api) => {
    const res = await api.POST('/v1/admin/users/{id}/reveal', { params: { path: { id } }, body: { reason } });
    return { data: res.data, message: 'Shown below. This view was recorded in the audit log.' };
  });
}

export async function suspendUser(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(
    (api) => api.POST('/v1/admin/users/{id}/suspend', { params: { path: { id } }, body: { reason } }).then(() => {}),
    {
      revalidate: at(id),
      message: 'Suspended. They’re signed out everywhere and can’t sign in.',
    },
  );
}

export async function unsuspendUser(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(
    (api) => api.POST('/v1/admin/users/{id}/unsuspend', { params: { path: { id } }, body: { reason } }).then(() => {}),
    {
      revalidate: at(id),
      message: 'The account is active again.',
    },
  );
}

export async function forceLogout(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(
    async (api) => {
      const res = await api.POST('/v1/admin/users/{id}/logout', { params: { path: { id } }, body: { reason } });
      return { message: `Signed out of ${res.data?.revokedSessions ?? 0} session(s).` };
    },
    { revalidate: at(id) },
  );
}

export async function grantPremium(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  const ends = str(form, 'endsAt');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ends))
    return { status: 'error', message: 'Pick the last day of the grant.', fields: { endsAt: 'Required' } };
  const endsAt = new Date(`${ends}T23:59:59+05:30`).toISOString();
  if (Date.parse(endsAt) <= Date.now())
    return { status: 'error', message: 'The end date must be in the future.', fields: { endsAt: 'In the future' } };
  return adminAction(
    (api) =>
      api.POST('/v1/admin/users/{id}/premium', { params: { path: { id } }, body: { endsAt, reason } }).then(() => {}),
    {
      revalidate: at(id),
      message: 'Premium granted.',
    },
  );
}

export async function revokeGrant(id: string, grantId: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(
    (api) =>
      api
        .DELETE('/v1/admin/users/{id}/premium/{grantId}', { params: { path: { id, grantId } }, body: { reason } })
        .then(() => {}),
    { revalidate: at(id), message: 'Grant ended.' },
  );
}

export async function changeRole(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  const role = str(form, 'role') as Role;
  if (!ROLES.includes(role)) return { status: 'error', message: 'Pick a role.' };
  return adminAction(
    async (api) => {
      const res = await api.PUT('/v1/admin/users/{id}/role', { params: { path: { id } }, body: { role, reason } });
      return { message: `Role changed from ${res.data?.before} to ${res.data?.after}. Their sessions were ended.` };
    },
    { revalidate: at(id) },
  );
}

export async function scheduleDeletion(id: string, form: FormData): Promise<ActionResult> {
  const reason = reasonOf(form);
  if (typeof reason !== 'string') return reason;
  return adminAction(
    async (api) => {
      const res = await api.POST('/v1/admin/users/{id}/deletion', { params: { path: { id } }, body: { reason } });
      return {
        message: `Deletion scheduled${res.data?.scheduledFor ? ` for ${new Date(res.data.scheduledFor).toDateString()}` : ''}. They were emailed a link to cancel.`,
      };
    },
    { revalidate: at(id) },
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { cancelInvite, inviteStaff, revokeStaff } from '@/actions/staff';
import { AdminForm, FieldError, ReasonField, Submit } from '@/components/AdminForm';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime, relative } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Staff' };
const ROLES = [
  ['support', 'Support: help requests, user lookups'],
  ['content_manager', 'Content manager: drafts (not publishing)'],
  ['analyst', 'Analyst: read-only analytics and AI costs'],
  ['admin', 'Admin: everything except roles'],
  ['super_admin', 'Super admin: everything, including staff'],
] as const;

export default async function StaffPage() {
  const me = await getMe();
  if (!can(me.permissions, 'roles:write')) return <Forbidden section="Staff" />;
  const res = await authed((api) => api.GET('/v1/admin/staff').then(data), '/staff');
  return (
    <>
      <PageHead
        eyebrow="Security"
        title="Staff"
        lede="Everyone with dashboard access. Staff must use an authenticator app; invitations expire after 72 hours."
      />
      <div className="grid-main-side">
        <div className="stack">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last sign-in</th>
                  <th>Remove access</th>
                </tr>
              </thead>
              <tbody>
                {res.items.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/users/${s.id}`} className="row-link">
                        {s.email}
                      </Link>
                      {s.id === me.id ? (
                        <span className="pill" style={{ marginLeft: 6 }}>
                          you
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <span className="pill blue">{s.role.replace('_', ' ')}</span>
                    </td>
                    <td>
                      <Status value={s.status} />
                    </td>
                    <td className="nowrap">{relative(s.lastLoginAt)}</td>
                    <td>
                      {s.id !== me.id ? (
                        <AdminForm
                          action={revokeStaff.bind(null, s.id)}
                          confirm={`Remove dashboard access for ${s.email}?`}
                          className="actions"
                        >
                          <input
                            name="reason"
                            aria-label={`Reason for removing ${s.email}`}
                            placeholder="Reason"
                            required
                            minLength={3}
                            style={{ minWidth: 140 }}
                          />
                          <Submit variant="btn-danger" small>
                            Remove
                          </Submit>
                        </AdminForm>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <section className="card">
            <h2>Pending invitations</h2>
            {res.pendingInvites.length ? (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Sent</th>
                      <th>Expires</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {res.pendingInvites.map((i) => (
                      <tr key={i.id}>
                        <td>{i.email}</td>
                        <td>{i.role.replace('_', ' ')}</td>
                        <td>{relative(i.createdAt)}</td>
                        <td>{dateTime(i.expiresAt)}</td>
                        <td>
                          <AdminForm
                            action={cancelInvite.bind(null, i.id)}
                            confirm={`Cancel the invitation for ${i.email}?`}
                          >
                            <Submit variant="btn-ghost" small>
                              Cancel
                            </Submit>
                          </AdminForm>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">None.</p>
            )}
          </section>
        </div>
        <aside className="card">
          <h3>Invite someone</h3>
          <p className="muted small" style={{ marginBottom: 8 }}>
            Needs a fresh code. They get an email link to set a password, then set up their authenticator at first
            sign-in.
          </p>
          <AdminForm action={inviteStaff} resetOnSuccess className="stack-sm">
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" required />
              <FieldError name="email" />
            </div>
            <fieldset className="fieldset">
              <legend>Role</legend>
              {ROLES.map(([r, label]) => (
                <label key={r} className="check" style={{ alignItems: 'flex-start' }}>
                  <input type="radio" name="role" value={r} defaultChecked={r === 'support'} /> <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <ReasonField />
            <Submit>Send invitation</Submit>
          </AdminForm>
        </aside>
      </div>
    </>
  );
}

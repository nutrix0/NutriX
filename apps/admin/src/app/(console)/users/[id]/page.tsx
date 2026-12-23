import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import {
  changeRole,
  forceLogout,
  grantPremium,
  revealUser,
  revokeGrant,
  scheduleDeletion,
  suspendUser,
  unsuspendUser,
} from '@/actions/users';
import { AdminForm, ReasonField, Submit } from '@/components/AdminForm';
import { Forbidden } from '@/components/Forbidden';
import { Notice, PageHead, Status } from '@/components/PageHead';
import { RevealResult } from '@/components/RevealResult';
import { authed, getMe } from '@/lib/auth/session';
import { date, dateTime, humanize, isFuture, istDay, num, relative } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'User' };
const ROLES = ['user', 'support', 'content_manager', 'analyst', 'admin', 'super_admin'] as const;

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  if (!can(me.permissions, 'users:read')) return <Forbidden section="Users" />;
  const u = await authed(async (api) => {
    try {
      return data(await api.GET('/v1/admin/users/{id}', { params: { path: { id } } }));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
      throw err;
    }
  }, `/users/${id}`);
  const write = can(me.permissions, 'users:write');
  const self = u.id === me.id;
  const activeGrants = u.grants.filter((g) => !g.revokedAt && isFuture(g.endsAt));
  const activity = Object.entries((u.activity ?? {}) as Record<string, number>);

  return (
    <>
      <PageHead
        crumbs={[{ href: '/users', label: 'Users' }]}
        title={<span className="mono">{u.email}</span>}
        lede={
          <>
            <Status value={u.status} />{' '}
            {u.tier === 'premium' ? <Status value="premium" /> : <span className="pill">free</span>}{' '}
            {u.role !== 'user' ? <span className="pill blue">{u.role.replace('_', ' ')}</span> : null} · joined{' '}
            {date(u.createdAt)} · last active {relative(u.lastActiveAt)} · id <code>{u.id}</code>
          </>
        }
      />
      {u.deletionScheduledFor ? (
        <Notice tone="danger" title="Deletion scheduled.">
          This account and everything in it will be erased on {date(u.deletionScheduledFor)}, unless they sign in and
          cancel.
        </Notice>
      ) : null}
      <div className="grid-main-side" style={{ marginTop: 14 }}>
        <div className="stack">
          <section className="card">
            <h2>Account</h2>
            <dl className="facts">
              <dt>Name</dt>
              <dd>
                {u.displayName ?? '—'} <span className="muted small">(masked)</span>
              </dd>
              <dt>Language</dt>
              <dd>{u.locale === 'hi' ? 'Hindi' : 'English'}</dd>
              <dt>Time zone</dt>
              <dd>{u.timezone}</dd>
              <dt>Email verified</dt>
              <dd>{u.emailVerified ? 'Yes' : 'No'}</dd>
              <dt>Signs in with</dt>
              <dd>{u.signInMethods.map(humanize).join(', ') || '—'}</dd>
              <dt>Last sign-in</dt>
              <dd>{dateTime(u.lastLoginAt)}</dd>
              <dt>Onboarding</dt>
              <dd>{u.onboarding.completed ? 'Complete' : `In progress (next: ${humanize(u.onboarding.nextStep)})`}</dd>
            </dl>
            <p className="muted small" style={{ marginTop: 10 }}>
              Health answers, body measurements and log contents are never shown here.
            </p>
          </section>
          <section className="card">
            <header>
              <h2>Plan</h2>
              {can(me.permissions, 'subscriptions:read') ? (
                <Link href={`/billing?userId=${u.id}`}>Subscriptions and payments →</Link>
              ) : null}
            </header>
            <dl className="facts">
              <dt>Tier</dt>
              <dd>{u.entitlement.tier === 'premium' ? 'Premium' : 'Free'}</dd>
              <dt>Source</dt>
              <dd>{humanize(u.entitlement.source)}</dd>
              <dt>Status</dt>
              <dd>
                <Status value={u.entitlement.status} />
              </dd>
              <dt>Plan</dt>
              <dd>{humanize(u.entitlement.planId)}</dd>
              <dt>Current period ends</dt>
              <dd>
                {date(u.entitlement.currentPeriodEnd)}
                {u.entitlement.cancelAtPeriodEnd ? ' (won’t renew)' : ''}
              </dd>
            </dl>
            {u.grants.length ? (
              <div className="table-wrap" style={{ marginTop: 12 }}>
                <table className="data">
                  <thead>
                    <tr>
                      <th>Premium grant</th>
                      <th>From</th>
                      <th>Until</th>
                      <th>State</th>
                      {write ? <th>End it</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {u.grants.map((g) => {
                      const live = !g.revokedAt && isFuture(g.endsAt);
                      return (
                        <tr key={g.id}>
                          <td>{g.reason}</td>
                          <td className="nowrap">{date(g.startsAt)}</td>
                          <td className="nowrap">{date(g.endsAt)}</td>
                          <td>
                            {g.revokedAt ? (
                              <span className="pill red">ended {date(g.revokedAt)}</span>
                            ) : live ? (
                              <Status value="active" />
                            ) : (
                              <span className="pill">expired</span>
                            )}
                          </td>
                          {write ? (
                            <td>
                              {live ? (
                                <AdminForm
                                  action={revokeGrant.bind(null, u.id, g.id)}
                                  confirm="End this Premium grant now?"
                                  className="actions"
                                >
                                  <input
                                    name="reason"
                                    aria-label="Reason"
                                    placeholder="Reason"
                                    required
                                    minLength={3}
                                    style={{ minWidth: 140 }}
                                  />
                                  <Submit variant="btn-secondary" small>
                                    End
                                  </Submit>
                                </AdminForm>
                              ) : null}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
          <section className="card">
            <h2>Signed-in devices</h2>
            {u.sessions.length ? (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Platform</th>
                      <th>Signed in</th>
                      <th>Last used</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.sessions.map((s) => (
                      <tr key={s.id}>
                        <td>{humanize(s.platform)}</td>
                        <td>{dateTime(s.createdAt)}</td>
                        <td>{relative(s.lastUsedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No active sessions.</p>
            )}
          </section>
          <section className="card">
            <h2>Consents</h2>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Purpose</th>
                    <th>State</th>
                    <th>Notice version</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {u.consents.map((c) => (
                    <tr key={c.purpose}>
                      <td>{humanize(c.purpose)}</td>
                      <td>
                        {c.granted ? (
                          <span className="pill green">granted</span>
                        ) : (
                          <span className="pill">not given</span>
                        )}
                      </td>
                      <td>{c.noticeVersion ?? '—'}</td>
                      <td>{dateTime(c.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {u.consents.length === 0 ? <p className="empty">No consent records.</p> : null}
            </div>
          </section>
          <section className="card">
            <h2>Activity</h2>
            {activity.length ? (
              <dl className="facts">
                {activity.map(([k, v]) => (
                  <div key={k} style={{ display: 'contents' }}>
                    <dt>{humanize(k)}</dt>
                    <dd>{num(v)}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="muted">Nothing logged yet.</p>
            )}
          </section>
        </div>
        <aside className="stack" aria-label="Actions">
          {can(me.permissions, 'users:pii:read') ? (
            <section className="card">
              <h3>Reveal personal details</h3>
              <p className="muted small" style={{ marginBottom: 8 }}>
                Shows the full email, name and date of birth. Needs a fresh authenticator code and is recorded with your
                reason.
              </p>
              <AdminForm action={revealUser.bind(null, u.id)} className="stack-sm" showSuccess>
                <ReasonField placeholder="e.g. Support ticket #123: confirming identity" />
                <Submit variant="btn-secondary">Reveal</Submit>
                <RevealResult />
              </AdminForm>
            </section>
          ) : null}
          {write && !self ? (
            <>
              <section className="card">
                <h3>{u.status === 'suspended' ? 'Lift suspension' : 'Suspend'}</h3>
                <p className="muted small" style={{ marginBottom: 8 }}>
                  {u.status === 'suspended'
                    ? 'They can sign in again.'
                    : 'Signs them out everywhere and blocks sign-in until lifted.'}
                </p>
                <AdminForm
                  // A new form per state, so the suspend reason doesn't carry over into "Lift suspension".
                  key={u.status}
                  action={(u.status === 'suspended' ? unsuspendUser : suspendUser).bind(null, u.id)}
                  confirm={
                    u.status === 'suspended'
                      ? 'Lift the suspension?'
                      : 'Suspend this account? They will be signed out everywhere.'
                  }
                  className="stack-sm"
                >
                  <ReasonField />
                  <Submit variant={u.status === 'suspended' ? 'btn' : 'btn-danger'}>
                    {u.status === 'suspended' ? 'Lift suspension' : 'Suspend account'}
                  </Submit>
                </AdminForm>
              </section>
              <section className="card">
                <h3>Sign out everywhere</h3>
                <AdminForm
                  action={forceLogout.bind(null, u.id)}
                  confirm="Sign this person out on every device?"
                  className="stack-sm"
                >
                  <ReasonField />
                  <Submit variant="btn-secondary">Sign out all devices</Submit>
                </AdminForm>
              </section>
              <section className="card">
                <h3>Give Premium</h3>
                <p className="muted small" style={{ marginBottom: 8 }}>
                  A grant (source “grant”), on top of any subscription.{' '}
                  {activeGrants.length ? `${activeGrants.length} active now.` : ''}
                </p>
                <AdminForm action={grantPremium.bind(null, u.id)} className="stack-sm">
                  <div className="field">
                    <label htmlFor="endsAt">Until (last day, India time)</label>
                    <input id="endsAt" name="endsAt" type="date" min={istDay(-1)} required />
                  </div>
                  <ReasonField placeholder="e.g. Compensation for outage" />
                  <Submit variant="btn-secondary">Grant Premium</Submit>
                </AdminForm>
              </section>
            </>
          ) : null}
          {can(me.permissions, 'roles:write') && !self ? (
            <section className="card">
              <h3>Role</h3>
              <p className="muted small" style={{ marginBottom: 8 }}>
                Needs a fresh code. Their sessions end, and staff roles must set up an authenticator at next sign-in.
              </p>
              <AdminForm action={changeRole.bind(null, u.id)} confirm="Change this person’s role?" className="stack-sm">
                <div className="field">
                  <label htmlFor="role">New role</label>
                  <select id="role" name="role" defaultValue={u.role}>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <ReasonField />
                <Submit variant="btn-secondary">Change role</Submit>
              </AdminForm>
            </section>
          ) : null}
          {write && !self && !u.deletionScheduledFor ? (
            <section className="card">
              <h3>Delete account</h3>
              <p className="muted small" style={{ marginBottom: 8 }}>
                Runs the normal deletion on their behalf: 30 days’ grace, signed out everywhere, renewals stopped, and
                they get an email to cancel.
              </p>
              <AdminForm
                action={scheduleDeletion.bind(null, u.id)}
                confirm="Schedule this account for deletion in 30 days?"
                className="stack-sm"
              >
                <ReasonField placeholder="e.g. Deletion request by email, ticket #45" />
                <Submit variant="btn-danger">Schedule deletion</Submit>
              </AdminForm>
            </section>
          ) : null}
          {self ? <Notice>This is your own account. Change it from My account, or ask another admin.</Notice> : null}
        </aside>
      </div>
    </>
  );
}

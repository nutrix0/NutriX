import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import { assignTicket, replyTicket, setTicketStatus } from '@/actions/support';
import { AdminForm, FieldError, Submit } from '@/components/AdminForm';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime, humanize } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Help request' };
const STATUSES = ['open', 'pending_user', 'resolved', 'closed'] as const;

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  if (!can(me.permissions, 'support:tickets')) return <Forbidden section="Support" />;
  const t = await authed(async (api) => {
    try {
      return data(await api.GET('/v1/admin/support/tickets/{id}', { params: { path: { id } } }));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
      throw err;
    }
  }, `/support/${id}`);
  const mine = t.assigneeId === me.id;
  return (
    <>
      <PageHead
        crumbs={[{ href: '/support', label: 'Support' }]}
        title={`#${t.number} · ${t.subject}`}
        lede={
          <>
            <Status value={t.status} /> · {humanize(t.category)} · opened {dateTime(t.createdAt)} ·{' '}
            {can(me.permissions, 'users:read') ? (
              <Link href={`/users/${t.userId}`}>view the person</Link>
            ) : (
              <span className="mono">{t.userId.slice(-8)}</span>
            )}
          </>
        }
      />
      <div className="grid-main-side">
        <div className="stack">
          <section className="card">
            <h2>Conversation</h2>
            <ol className="timeline">
              {(t.messages ?? []).map((m) => (
                <li key={m.id} className={m.internal ? 'internal' : m.author === 'staff' ? 'staff' : ''}>
                  <div className="small">
                    <strong>
                      {m.author === 'user'
                        ? 'Them'
                        : m.staffId === me.id
                          ? 'You'
                          : `Staff ${m.staffId?.slice(-6) ?? ''}`}
                    </strong>
                    {m.internal ? (
                      <span className="pill amber" style={{ marginLeft: 6 }}>
                        internal note
                      </span>
                    ) : null}{' '}
                    · {dateTime(m.at)}
                  </div>
                  <div className="message-body">{m.body}</div>
                </li>
              ))}
            </ol>
          </section>
          <section className="card">
            <h2>Reply</h2>
            <AdminForm action={replyTicket.bind(null, t.id)} resetOnSuccess className="stack-sm">
              <div className="field">
                <label htmlFor="body">Message</label>
                <textarea id="body" name="body" rows={5} maxLength={5000} />
                <FieldError name="body" />
              </div>
              <div className="actions">
                <label className="check">
                  <input type="checkbox" name="internal" /> Internal note (not sent to them)
                </label>
                <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <label htmlFor="reply-status">Then mark as</label>
                  <select id="reply-status" name="status" defaultValue="">
                    <option value="">Waiting on them (default)</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {humanize(s)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Submit>Send</Submit>
            </AdminForm>
          </section>
        </div>
        <aside className="stack">
          <section className="card stack-sm">
            <h3>Assigned to</h3>
            <p>{t.assigneeId ? mine ? 'You' : <span className="mono">{t.assigneeId}</span> : 'Nobody yet'}</p>
            <div className="actions">
              {!mine ? (
                <AdminForm action={assignTicket.bind(null, t.id, me.id)}>
                  <Submit variant="btn-secondary" small>
                    Assign to me
                  </Submit>
                </AdminForm>
              ) : null}
              {t.assigneeId ? (
                <AdminForm action={assignTicket.bind(null, t.id, null)}>
                  <Submit variant="btn-ghost" small>
                    Unassign
                  </Submit>
                </AdminForm>
              ) : null}
            </div>
          </section>
          <section className="card stack-sm">
            <h3>Status</h3>
            <AdminForm action={setTicketStatus.bind(null, t.id)} className="actions">
              <label htmlFor="status" className="sr-only">
                Status
              </label>
              <select id="status" name="status" defaultValue={t.status}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {humanize(s)}
                  </option>
                ))}
              </select>
              <Submit variant="btn-secondary" small>
                Update
              </Submit>
            </AdminForm>
            <p className="help">
              Closed requests can’t be reopened by the person; resolved ones reopen when they reply.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}

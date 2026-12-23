import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { Pager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { humanize, relative } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Support' };

const STATUSES = ['open', 'pending_user', 'resolved', 'closed'] as const;
const CATEGORIES = [
  'account',
  'billing',
  'workouts',
  'nutrition',
  'bug',
  'feature_request',
  'privacy',
  'other',
] as const;
type Q = { status?: string; category?: string; assignee?: string; userId?: string; cursor?: string };

export default async function SupportPage({ searchParams }: { searchParams: Promise<Q> }) {
  const me = await getMe();
  if (!can(me.permissions, 'support:tickets')) return <Forbidden section="Support" />;
  const p = await searchParams;
  const status = (STATUSES as readonly string[]).includes(p.status ?? '')
    ? (p.status as (typeof STATUSES)[number])
    : p.status === 'all'
      ? undefined
      : 'open';
  const category = (CATEGORIES as readonly string[]).includes(p.category ?? '')
    ? (p.category as (typeof CATEGORIES)[number])
    : undefined;
  const res = await authed(
    (api) =>
      api
        .GET('/v1/admin/support/tickets', {
          params: {
            query: {
              ...(status ? { status } : {}),
              ...(category ? { category } : {}),
              ...(p.assignee === 'me'
                ? { assigneeId: me.id }
                : p.assignee === 'none'
                  ? { unassigned: 'true' as const }
                  : {}),
              ...(p.userId ? { userId: p.userId } : {}),
              ...(p.cursor ? { cursor: p.cursor } : {}),
              limit: 50,
            },
          },
        })
        .then(data),
    '/support',
  );
  const tab = (s: string) => {
    const q = new URLSearchParams({
      status: s,
      ...(p.assignee ? { assignee: p.assignee } : {}),
      ...(category ? { category } : {}),
    });
    return `/support?${q}`;
  };
  return (
    <>
      <PageHead
        eyebrow="Support"
        title="Help requests"
        lede="Replies reach the person in the app and by notification. Internal notes stay between staff."
        actions={
          <Link className="btn-secondary" href="/support/feedback">
            App feedback
          </Link>
        }
      />
      <nav className="tabs" aria-label="Ticket status">
        {[...STATUSES, 'all'].map((s) => (
          <Link key={s} href={tab(s)} aria-current={(status ?? 'all') === s ? 'page' : undefined}>
            {humanize(s)}
            {s !== 'all' && res.countsByStatus[s] !== undefined ? (
              <span className="muted"> ({res.countsByStatus[s]})</span>
            ) : null}
          </Link>
        ))}
      </nav>
      <form className="filters" aria-label="Filter tickets">
        <input type="hidden" name="status" value={status ?? 'all'} />
        <div className="field">
          <label htmlFor="assignee">Assigned to</label>
          <select id="assignee" name="assignee" defaultValue={p.assignee ?? ''}>
            <option value="">Anyone</option>
            <option value="me">Me</option>
            <option value="none">Nobody</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="category">Topic</label>
          <select id="category" name="category" defaultValue={category ?? ''}>
            <option value="">Any</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {humanize(c)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="userId">User id</label>
          <input id="userId" name="userId" className="mono" defaultValue={p.userId} />
        </div>
        <button className="btn" type="submit">
          Filter
        </button>
      </form>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>#</th>
              <th>Subject</th>
              <th>Topic</th>
              <th>Status</th>
              <th>Waiting on</th>
              <th>Assigned</th>
              <th>Last message</th>
            </tr>
          </thead>
          <tbody>
            {res.items.map((t) => (
              <tr key={t.id}>
                <td className="mono">{t.number}</td>
                <td>
                  <Link className="row-link" href={`/support/${t.id}`}>
                    {t.subject}
                  </Link>
                  <span className="muted small"> · {t.messageCount} message(s)</span>
                </td>
                <td>{humanize(t.category)}</td>
                <td>
                  <Status value={t.status} />
                </td>
                <td>
                  {t.lastAuthor === 'user' && (t.status === 'open' || t.status === 'pending_user') ? (
                    <span className="pill amber">us</span>
                  ) : (
                    <span className="muted">them</span>
                  )}
                </td>
                <td>
                  {t.assigneeId ? (
                    t.assigneeId === me.id ? (
                      'Me'
                    ) : (
                      <span className="mono small">{t.assigneeId.slice(-8)}</span>
                    )
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td className="nowrap">{relative(t.lastMessageAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {res.items.length === 0 ? <p className="empty">No requests here.</p> : null}
      </div>
      <Pager
        basePath="/support"
        params={{ ...p, status: status ?? 'all' }}
        nextCursor={res.nextCursor}
        count={res.items.length}
      />
    </>
  );
}

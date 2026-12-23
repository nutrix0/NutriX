import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead } from '@/components/PageHead';
import { Pager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime, num } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Feedback' };

export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ rating?: string; screen?: string; cursor?: string }>;
}) {
  const me = await getMe();
  if (!can(me.permissions, 'support:tickets')) return <Forbidden section="Support" />;
  const p = await searchParams;
  const rating = Number(p.rating);
  const res = await authed(
    (api) =>
      api
        .GET('/v1/admin/feedback', {
          params: {
            query: {
              ...(rating >= 1 && rating <= 5 ? { rating } : {}),
              ...(p.screen ? { screen: p.screen } : {}),
              ...(p.cursor ? { cursor: p.cursor } : {}),
              limit: 50,
            },
          },
        })
        .then(data),
    '/support/feedback',
  );
  return (
    <>
      <PageHead
        crumbs={[{ href: '/support', label: 'Support' }]}
        title="App feedback"
        lede={`Last 30 days: ${num(res.last30Days.count)} ratings, average ${res.last30Days.averageRating === null ? '—' : num(res.last30Days.averageRating, 1)} of 5.`}
      />
      <form className="filters" aria-label="Filter feedback">
        <div className="field">
          <label htmlFor="rating">Rating</label>
          <select id="rating" name="rating" defaultValue={p.rating ?? ''}>
            <option value="">Any</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {r} ★
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="screen">Screen</label>
          <input id="screen" name="screen" defaultValue={p.screen} />
        </div>
        <button className="btn" type="submit">
          Filter
        </button>
      </form>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>When</th>
              <th>Rating</th>
              <th>Message</th>
              <th>Screen</th>
              <th>App</th>
              <th>User</th>
            </tr>
          </thead>
          <tbody>
            {res.items.map((f) => (
              <tr key={f.id}>
                <td className="nowrap">{dateTime(f.createdAt)}</td>
                <td aria-label={`${f.rating} of 5`}>
                  <span aria-hidden="true">{'★'.repeat(f.rating)}</span>
                  <span className="muted" aria-hidden="true">
                    {'★'.repeat(5 - f.rating)}
                  </span>
                </td>
                <td style={{ maxWidth: 420 }}>{f.message ?? <span className="muted">—</span>}</td>
                <td className="mono small">{f.screen ?? '—'}</td>
                <td className="small">{[f.platform, f.appVersion].filter(Boolean).join(' ') || '—'}</td>
                <td>
                  {can(me.permissions, 'users:read') ? (
                    <Link href={`/users/${f.userId}`} className="mono small">
                      {f.userId.slice(-8)}
                    </Link>
                  ) : (
                    <span className="mono small">{f.userId.slice(-8)}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {res.items.length === 0 ? <p className="empty">No feedback matches.</p> : null}
      </div>
      <Pager basePath="/support/feedback" params={p} nextCursor={res.nextCursor} count={res.items.length} />
    </>
  );
}

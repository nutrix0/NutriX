import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { Pager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime, num } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Campaigns' };

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const me = await getMe();
  if (!can(me.permissions, 'users:write')) return <Forbidden section="Campaigns" />;
  const p = await searchParams;
  const res = await authed(
    (api) =>
      api
        .GET('/v1/admin/campaigns', { params: { query: { ...(p.cursor ? { cursor: p.cursor } : {}), limit: 50 } } })
        .then(data),
    '/campaigns',
  );
  return (
    <>
      <PageHead
        eyebrow="Campaigns"
        title="Announcements and offers"
        lede="In-app inbox messages, optionally with a push, for a segment of people."
        actions={
          <Link className="btn" href="/campaigns/new">
            New campaign
          </Link>
        }
      />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Channels</th>
              <th>When</th>
              <th className="num">Targeted</th>
              <th className="num">Inbox</th>
              <th className="num">Push</th>
            </tr>
          </thead>
          <tbody>
            {res.items.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link className="row-link" href={`/campaigns/${c.id}`}>
                    {c.name}
                  </Link>
                </td>
                <td>
                  <Status value={c.status} />
                </td>
                <td>
                  Inbox{c.push ? ' + push' : ''}
                  {c.promotional ? (
                    <span className="pill amber" style={{ marginLeft: 6 }}>
                      promo
                    </span>
                  ) : null}
                </td>
                <td className="nowrap">{dateTime(c.finishedAt ?? c.startedAt ?? c.scheduledFor ?? c.createdAt)}</td>
                <td className="num">{num(c.counts.targeted)}</td>
                <td className="num">{num(c.counts.inbox)}</td>
                <td className="num">{num(c.counts.push)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {res.items.length === 0 ? <p className="empty">No campaigns yet.</p> : null}
      </div>
      <Pager basePath="/campaigns" params={p} nextCursor={res.nextCursor} count={res.items.length} />
    </>
  );
}

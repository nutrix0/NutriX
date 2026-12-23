import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { PagePager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { isContentType, TYPE_LABEL } from '@/lib/content-spec';
import { date } from '@/lib/format';
import { can } from '@/lib/permissions';

type Q = { status?: string; q?: string; page?: string };
const STATUSES = ['published', 'retired', 'draft', 'in_review', 'rejected'] as const;

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  const { type } = await params;
  return { title: isContentType(type) ? TYPE_LABEL[type].many : 'Content' };
}

export default async function ContentList({
  params,
  searchParams,
}: {
  params: Promise<{ type: string }>;
  searchParams: Promise<Q>;
}) {
  const { type } = await params;
  if (!isContentType(type)) notFound();
  const me = await getMe();
  if (!can(me.permissions, 'content:write')) return <Forbidden section="Content" />;
  const p = await searchParams;
  const status = (STATUSES as readonly string[]).includes(p.status ?? '')
    ? (p.status as (typeof STATUSES)[number])
    : undefined;
  const page = Math.max(1, Number(p.page) || 1);
  const res = await authed(
    (api) =>
      api
        .GET('/v1/admin/content/{type}', {
          params: {
            path: { type },
            query: { ...(status ? { status } : {}), ...(p.q ? { q: p.q.trim().slice(0, 80) } : {}), page, limit: 50 },
          },
        })
        .then(data),
    `/content/${type}`,
  );
  const label = TYPE_LABEL[type];
  return (
    <>
      <PageHead
        crumbs={[{ href: '/content', label: 'Content' }]}
        title={label.many}
        actions={
          <Link className="btn" href={`/content/${type}/new`}>
            New {label.one.toLowerCase()}
          </Link>
        }
      />
      <form className="filters" role="search" aria-label={`Find ${label.many.toLowerCase()}`}>
        <div className="field">
          <label htmlFor="q">Name, alias or {label.key}</label>
          <input id="q" name="q" type="search" defaultValue={p.q} style={{ minWidth: 240 }} />
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status ?? ''}>
            <option value="">Any</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
        <button className="btn" type="submit">
          Search
        </button>
        <Link className="btn-ghost" href={`/content/${type}`}>
          Clear
        </Link>
      </form>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Name</th>
              <th>{label.key === 'slug' ? 'Slug' : 'Code'}</th>
              <th>Live</th>
              <th>Open draft</th>
              <th>Source</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {res.items.map((i) => (
              <tr key={i.key}>
                <td>
                  <Link className="row-link" href={`/content/${type}/${i.key}`}>
                    {i.name || i.key}
                  </Link>
                </td>
                <td className="mono small">{i.key}</td>
                <td>{i.status ? <Status value={i.status} /> : <span className="muted">not live yet</span>}</td>
                <td>{i.openRevision ? <Status value={i.openRevision.status} /> : '—'}</td>
                <td>{i.source === 'cms' ? `CMS r${i.revision}` : i.source === 'import' ? 'Import' : '—'}</td>
                <td className="nowrap">{date(i.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {res.items.length === 0 ? <p className="empty">Nothing matches.</p> : null}
      </div>
      <PagePager basePath={`/content/${type}`} params={p} page={res.page} limit={res.limit} total={res.total} />
    </>
  );
}

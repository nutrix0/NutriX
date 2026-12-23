import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { PagePager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { CONTENT_TYPES, isContentType, TYPE_LABEL } from '@/lib/content-spec';
import { num, relative } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Content' };

type Q = { status?: string; type?: string; mine?: string; page?: string };
const QUEUE = ['in_review', 'draft', 'rejected'] as const;

export default async function ContentHome({ searchParams }: { searchParams: Promise<Q> }) {
  const me = await getMe();
  if (!can(me.permissions, 'content:write')) return <Forbidden section="Content" />;
  const p = await searchParams;
  const status = (QUEUE as readonly string[]).includes(p.status ?? '')
    ? (p.status as (typeof QUEUE)[number])
    : 'in_review';
  const type = p.type && isContentType(p.type) ? p.type : undefined;
  const page = Math.max(1, Number(p.page) || 1);
  const [overview, queue] = await authed(
    (api) =>
      Promise.all([
        api.GET('/v1/admin/content').then(data),
        api
          .GET('/v1/admin/content/queue', {
            params: {
              query: {
                status,
                ...(type ? { type } : {}),
                ...(p.mine === 'true' ? { mine: 'true' as const } : {}),
                page,
                limit: 25,
              },
            },
          })
          .then(data),
      ]),
    '/content',
  );
  const publisher = can(me.permissions, 'content:publish');
  return (
    <>
      <PageHead
        eyebrow="Content"
        title="Library and review queue"
        lede={
          publisher
            ? 'Drafts by content managers and other admins wait here for you. You can’t publish your own work, or anything you edited: a second person always reviews it.'
            : 'Create and edit drafts, then submit them. An admin reviews and publishes them.'
        }
        actions={
          <Link href="/content/legal" className="btn-secondary">
            Legal documents
          </Link>
        }
      />
      <section className="kpis" aria-label="Library">
        {overview.types.map((t) => (
          <Link
            key={t.type}
            href={`/content/${t.type}`}
            className="kpi"
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            <div className="label">{TYPE_LABEL[t.type].many}</div>
            <div className="value">{num(t.published)}</div>
            <div className="sub">
              {t.inReview ? `${t.inReview} in review · ` : ''}
              {t.drafts ? `${t.drafts} drafts · ` : ''}
              {t.retired} retired · v{t.version}
            </div>
          </Link>
        ))}
      </section>
      <section style={{ marginTop: 20 }}>
        <h2 style={{ marginBottom: 8 }}>Queue</h2>
        <nav className="tabs" aria-label="Queue status">
          {QUEUE.map((s) => (
            <Link
              key={s}
              href={`/content?status=${s}${type ? `&type=${type}` : ''}${p.mine === 'true' ? '&mine=true' : ''}`}
              aria-current={s === status ? 'page' : undefined}
            >
              {s === 'in_review' ? 'Waiting for review' : s === 'draft' ? 'Drafts' : 'Sent back'}
            </Link>
          ))}
        </nav>
        <form className="filters" aria-label="Filter the queue">
          <input type="hidden" name="status" value={status} />
          <div className="field">
            <label htmlFor="type">Type</label>
            <select id="type" name="type" defaultValue={type ?? ''}>
              <option value="">All</option>
              {CONTENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t].many}
                </option>
              ))}
            </select>
          </div>
          <label className="check">
            <input type="checkbox" name="mine" value="true" defaultChecked={p.mine === 'true'} /> Only mine
          </label>
          <button className="btn" type="submit">
            Filter
          </button>
        </form>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Item</th>
                <th>Type</th>
                <th>Revision</th>
                <th>Status</th>
                <th className="num">Problems</th>
                <th>Safety</th>
                <th>Updated</th>
                {publisher ? <th>You can review</th> : null}
              </tr>
            </thead>
            <tbody>
              {queue.items.map((r) => (
                <tr key={`${r.type}-${r.key}-${r.revision}`}>
                  <td>
                    <Link className="row-link" href={`/content/${r.type}/${r.key}`}>
                      {r.name || r.key}
                    </Link>
                    <div className="mono muted small">{r.key}</div>
                  </td>
                  <td>{TYPE_LABEL[r.type].one}</td>
                  <td>
                    r{r.revision}
                    {r.baseRevision ? (
                      <span className="muted small"> (from r{r.baseRevision})</span>
                    ) : (
                      <span className="muted small"> (new)</span>
                    )}
                  </td>
                  <td>
                    <Status value={r.status} />
                  </td>
                  <td className="num">{r.errorCount ? <span className="pill red">{r.errorCount}</span> : '0'}</td>
                  <td>
                    {r.safetyChanges.length ? (
                      <span className="pill amber" title={r.safetyChanges.join('; ')}>
                        {r.safetyChanges.length} change(s)
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="nowrap">{relative(r.updatedAt)}</td>
                  {publisher ? (
                    <td>
                      {r.reviewable ? (
                        <span className="pill green">yes</span>
                      ) : (
                        <span className="muted small" title="You wrote or edited this revision">
                          no (yours)
                        </span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
          {queue.items.length === 0 ? (
            <p className="empty">
              Nothing {status === 'in_review' ? 'waiting for review' : status === 'draft' ? 'in draft' : 'sent back'}.
            </p>
          ) : null}
        </div>
        <PagePager basePath="/content" params={p} page={queue.page} limit={queue.limit} total={queue.total} />
      </section>
    </>
  );
}

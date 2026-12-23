import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { AuditVerify } from '@/components/AuditVerify';
import { Forbidden } from '@/components/Forbidden';
import { PageHead } from '@/components/PageHead';
import { Pager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Audit log' };
type Q = {
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  from?: string;
  to?: string;
  cursor?: string;
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<Q> }) {
  const me = await getMe();
  if (!can(me.permissions, 'audit:read')) return <Forbidden section="Audit log" />;
  const p = await searchParams;
  const cursor = Number(p.cursor);
  const res = await authed(
    (api) =>
      api
        .GET('/v1/admin/audit', {
          params: {
            query: {
              ...(p.actorId ? { actorId: p.actorId.trim() } : {}),
              ...(p.action ? { action: p.action.trim() } : {}),
              ...(p.targetType ? { targetType: p.targetType.trim() } : {}),
              ...(p.targetId ? { targetId: p.targetId.trim() } : {}),
              ...(p.from ? { from: new Date(`${p.from}T00:00:00+05:30`).toISOString() } : {}),
              ...(p.to ? { to: new Date(`${p.to}T23:59:59+05:30`).toISOString() } : {}),
              ...(cursor > 0 ? { cursor } : {}),
              limit: 100,
            },
          },
        })
        .then(data),
    '/audit',
  );
  return (
    <>
      <PageHead
        eyebrow="Security"
        title="Audit log"
        lede="Every staff action, newest first, with who, why and what changed (personal data redacted). Entries are hash-chained, so editing or deleting one breaks the chain."
        actions={<AuditVerify />}
      />
      <form className="filters" aria-label="Filter the audit log">
        <div className="field">
          <label htmlFor="action">Action</label>
          <input id="action" name="action" defaultValue={p.action} placeholder="e.g. config.update" className="mono" />
        </div>
        <div className="field">
          <label htmlFor="actorId">Staff id</label>
          <input id="actorId" name="actorId" defaultValue={p.actorId} className="mono" />
        </div>
        <div className="field">
          <label htmlFor="targetType">Target type</label>
          <input
            id="targetType"
            name="targetType"
            defaultValue={p.targetType}
            placeholder="e.g. user"
            className="mono"
          />
        </div>
        <div className="field">
          <label htmlFor="targetId">Target id</label>
          <input id="targetId" name="targetId" defaultValue={p.targetId} className="mono" />
        </div>
        <div className="field">
          <label htmlFor="from">From</label>
          <input id="from" name="from" type="date" defaultValue={p.from} />
        </div>
        <div className="field">
          <label htmlFor="to">To</label>
          <input id="to" name="to" type="date" defaultValue={p.to} />
        </div>
        <button className="btn" type="submit">
          Filter
        </button>
        <Link className="btn-ghost" href="/audit">
          Clear
        </Link>
      </form>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
              <th>Target</th>
              <th>Reason</th>
              <th>Changes</th>
            </tr>
          </thead>
          <tbody>
            {res.items.map((e) => (
              <tr key={e.seq}>
                <td className="num mono small">{e.seq}</td>
                <td className="nowrap">{dateTime(e.at)}</td>
                <td>
                  {e.actorId ? (
                    <Link href={`/audit?actorId=${e.actorId}`} className="mono small">
                      {e.actorId === me.id ? 'you' : e.actorId.slice(-8)}
                    </Link>
                  ) : (
                    <span className="muted">system</span>
                  )}
                  <div className="muted small">{e.actorRole.replace('_', ' ')}</div>
                </td>
                <td>
                  <Link href={`/audit?action=${encodeURIComponent(e.action)}`} className="mono small">
                    {e.action}
                  </Link>
                </td>
                <td className="small">
                  {e.targetType}
                  {e.targetId ? (
                    <div>
                      <Link
                        href={`/audit?targetType=${encodeURIComponent(e.targetType)}&targetId=${encodeURIComponent(e.targetId)}`}
                        className="mono"
                      >
                        {e.targetId.length > 24 ? `${e.targetId.slice(0, 24)}…` : e.targetId}
                      </Link>
                    </div>
                  ) : null}
                </td>
                <td className="small" style={{ maxWidth: 260 }}>
                  {e.reason ?? <span className="muted">—</span>}
                </td>
                <td>
                  {e.changes ? (
                    <details>
                      <summary className="small">Show</summary>
                      <pre className="json" style={{ maxWidth: 420 }}>
                        {JSON.stringify(e.changes, null, 2)}
                      </pre>
                    </details>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {res.items.length === 0 ? <p className="empty">No entries match.</p> : null}
      </div>
      <Pager basePath="/audit" params={p} nextCursor={res.nextCursor} count={res.items.length} />
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead, Status } from '@/components/PageHead';
import { Pager } from '@/components/Pager';
import { authed, getMe } from '@/lib/auth/session';
import { date, relative } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Users' };

type Q = {
  q?: string;
  role?: string;
  status?: string;
  tier?: string;
  createdFrom?: string;
  createdTo?: string;
  cursor?: string;
};
const ROLES = ['user', 'support', 'content_manager', 'analyst', 'admin', 'super_admin'] as const;
const STATUSES = ['active', 'suspended', 'pending_deletion'] as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<Q> }) {
  const me = await getMe();
  if (!can(me.permissions, 'users:read')) return <Forbidden section="Users" />;
  const p = await searchParams;
  const query = {
    ...(p.q ? { q: p.q.trim() } : {}),
    ...(p.role ? { role: p.role as (typeof ROLES)[number] } : {}),
    ...(p.status ? { status: p.status as (typeof STATUSES)[number] } : {}),
    ...(p.tier ? { tier: p.tier as 'free' | 'premium' } : {}),
    ...(p.createdFrom ? { createdFrom: p.createdFrom } : {}),
    ...(p.createdTo ? { createdTo: p.createdTo } : {}),
    ...(p.cursor ? { cursor: p.cursor } : {}),
    limit: 50,
  };
  const res = await authed((api) => api.GET('/v1/admin/users', { params: { query } }).then(data), '/users');
  return (
    <>
      <PageHead
        eyebrow="People"
        title="Users"
        lede="Search by an exact email address or user id. There is no partial search over personal data; emails stay masked until you reveal one with a reason."
      />
      <form className="filters" role="search" aria-label="Find users">
        <div className="field">
          <label htmlFor="q">Email or user id</label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={p.q}
            placeholder="name@example.com"
            style={{ minWidth: 260 }}
          />
        </div>
        <Select id="role" label="Role" value={p.role} options={ROLES} />
        <Select id="status" label="Status" value={p.status} options={STATUSES} />
        <Select id="tier" label="Plan" value={p.tier} options={['free', 'premium']} />
        <div className="field">
          <label htmlFor="createdFrom">Joined from</label>
          <input id="createdFrom" name="createdFrom" type="date" defaultValue={p.createdFrom} />
        </div>
        <div className="field">
          <label htmlFor="createdTo">to</label>
          <input id="createdTo" name="createdTo" type="date" defaultValue={p.createdTo} />
        </div>
        <button className="btn" type="submit">
          Search
        </button>
        <Link className="btn-ghost" href="/users">
          Clear
        </Link>
      </form>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Email (masked)</th>
              <th scope="col">Status</th>
              <th scope="col">Plan</th>
              <th scope="col">Role</th>
              <th scope="col">Language</th>
              <th scope="col">Joined</th>
              <th scope="col">Last active</th>
            </tr>
          </thead>
          <tbody>
            {res.items.map((u) => (
              <tr key={u.id}>
                <td>
                  <Link className="row-link mono" href={`/users/${u.id}`}>
                    {u.email}
                  </Link>
                </td>
                <td>
                  <Status value={u.status} />
                </td>
                <td>{u.tier === 'premium' ? <Status value="premium" /> : 'Free'}</td>
                <td>
                  {u.role === 'user' ? (
                    <span className="muted">user</span>
                  ) : (
                    <span className="pill blue">{u.role.replace('_', ' ')}</span>
                  )}
                </td>
                <td>{u.locale === 'hi' ? 'Hindi' : 'English'}</td>
                <td className="nowrap">{date(u.createdAt)}</td>
                <td className="nowrap">{relative(u.lastActiveAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {res.items.length === 0 ? (
          <p className="empty">{p.q ? 'No account has exactly that email or id.' : 'No users match these filters.'}</p>
        ) : null}
      </div>
      <Pager basePath="/users" params={p} nextCursor={res.nextCursor} count={res.items.length} />
    </>
  );
}

function Select({
  id,
  label,
  value,
  options,
}: {
  id: string;
  label: string;
  value?: string;
  options: readonly string[];
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={id} defaultValue={value ?? ''}>
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o.replace(/_/g, ' ')}
          </option>
        ))}
      </select>
    </div>
  );
}

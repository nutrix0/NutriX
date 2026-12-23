import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { relative } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Settings' };

const GROUPS: Record<string, string> = {
  app: 'App versions and maintenance',
  features: 'Feature flags',
  ads: 'Ads',
  billing: 'Billing display',
  ai: 'AI',
};

/** Shortest readable form of a value for the list. */
function preview(v: unknown): string {
  if (typeof v === 'boolean') return v ? 'On' : 'Off';
  if (v === null || v === undefined) return '—';
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return `${v.length} item(s)`;
  const entries = Object.entries(v as Record<string, unknown>);
  if (entries.every(([, x]) => typeof x === 'boolean')) {
    const on = entries.filter(([, x]) => x).length;
    return `${on} of ${entries.length} on`;
  }
  const s = JSON.stringify(v);
  return s.length > 70 ? `${s.slice(0, 70)}…` : s;
}

export default async function SettingsPage() {
  const me = await getMe();
  if (!can(me.permissions, 'config:write')) return <Forbidden section="Settings" />;
  const res = await authed((api) => api.GET('/v1/admin/config').then(data), '/settings');
  const groups = Object.keys(GROUPS).filter((g) => res.items.some((i) => i.group === g));
  return (
    <>
      <PageHead
        eyebrow="Settings"
        title="Remote config and feature flags"
        lede="Every change needs a fresh authenticator code and a reason, keeps a version history, and can be rolled back. Apps refresh their config about once a minute."
      />
      <div className="stack">
        {groups.map((g) => (
          <section key={g} className="card">
            <h2>{GROUPS[g]}</h2>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>What it does</th>
                    <th>Value</th>
                    <th>Version</th>
                    <th>Changed</th>
                  </tr>
                </thead>
                <tbody>
                  {res.items
                    .filter((i) => i.group === g)
                    .map((i) => (
                      <tr key={i.key}>
                        <td>
                          <Link className="row-link mono" href={`/settings/${encodeURIComponent(i.key)}`}>
                            {i.key}
                          </Link>
                        </td>
                        <td className="small">{i.description}</td>
                        <td className="mono small">
                          {preview(i.value)}
                          {i.isDefault ? (
                            <span className="pill" style={{ marginLeft: 6 }}>
                              default
                            </span>
                          ) : null}
                        </td>
                        <td>v{i.version}</td>
                        <td className="nowrap">{i.updatedAt ? relative(i.updatedAt) : '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

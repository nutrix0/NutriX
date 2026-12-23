import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApiError, data } from '@nutrix/api';
import { rollbackConfig } from '@/actions/config';
import { AdminForm, ReasonField, Submit } from '@/components/AdminForm';
import { ConfigForm } from '@/components/config/ConfigForm';
import { Forbidden } from '@/components/Forbidden';
import { Notice, PageHead } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { dateTime } from '@/lib/format';
import { can } from '@/lib/permissions';
import type { JsonSchema } from '@/lib/schema-form';

export const metadata: Metadata = { title: 'Setting' };

export default async function SettingPage({ params }: { params: Promise<{ key: string }> }) {
  const key = decodeURIComponent((await params).key);
  const me = await getMe();
  if (!can(me.permissions, 'config:write')) return <Forbidden section="Settings" />;
  const [item, history] = await authed(
    async (api) => {
      try {
        return await Promise.all([
          api.GET('/v1/admin/config/{key}', { params: { path: { key } } }).then(data),
          api.GET('/v1/admin/config/{key}/history', { params: { path: { key } } }).then(data),
        ]);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
        throw err;
      }
    },
    `/settings/${encodeURIComponent(key)}`,
  );
  return (
    <>
      <PageHead
        crumbs={[{ href: '/settings', label: 'Settings' }]}
        title={<span className="mono">{key}</span>}
        lede={
          <>
            {item.description} · version {item.version}
            {item.isDefault ? ' (default value)' : ''}
            {item.updatedAt ? ` · changed ${dateTime(item.updatedAt)}` : ''}
          </>
        }
      />
      <div className="grid-main-side">
        <section className="card">
          <h2>Value</h2>
          {item.schema ? (
            <ConfigForm
              configKey={key}
              schema={item.schema as JsonSchema}
              value={item.value}
              version={item.version}
              label="Value"
            />
          ) : (
            <Notice tone="warning">This key has no schema; it can’t be edited here.</Notice>
          )}
          <details style={{ marginTop: 12 }}>
            <summary className="small">Default value</summary>
            <pre className="json">{JSON.stringify(item.defaultValue, null, 2)}</pre>
          </details>
        </section>
        <aside className="card">
          <h3>History</h3>
          {history.items.length ? (
            <ol className="timeline">
              {history.items.map((h) => (
                <li key={h.version} className="staff">
                  <div className="small">
                    <strong>v{h.version}</strong> · {dateTime(h.at)} ·{' '}
                    <span className="mono">{h.updatedBy.slice(-8)}</span>
                  </div>
                  {h.reason ? <div className="message-body small">{h.reason}</div> : null}
                  <details>
                    <summary className="small">Value</summary>
                    <pre className="json">{JSON.stringify(h.value, null, 2)}</pre>
                  </details>
                  {h.version !== item.version ? (
                    <AdminForm
                      action={rollbackConfig.bind(null, key, h.version)}
                      confirm={`Roll ${key} back to v${h.version}?`}
                      className="stack-sm"
                    >
                      <ReasonField label="Reason for the rollback" />
                      <Submit variant="btn-secondary" small>
                        Roll back to v{h.version}
                      </Submit>
                    </AdminForm>
                  ) : (
                    <span className="pill green">current</span>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted small">Never changed: it uses the default.</p>
          )}
        </aside>
      </div>
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { Notice, PageHead, Status } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { humanize } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Legal documents' };

export default async function LegalPage() {
  const me = await getMe();
  if (!can(me.permissions, 'content:write')) return <Forbidden section="Content" />;
  const res = await authed((api) => api.GET('/v1/admin/content/legal').then(data), '/content/legal');
  return (
    <>
      <PageHead
        crumbs={[{ href: '/content', label: 'Content' }]}
        title="Legal documents"
        lede="Read-only. These are versioned with the code and change through a reviewed release."
      />
      <Notice>{res.note}</Notice>
      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table className="data">
          <thead>
            <tr>
              <th>Document</th>
              <th>Version</th>
              <th>Status</th>
              <th>Languages</th>
            </tr>
          </thead>
          <tbody>
            {res.documents.map((d) => (
              <tr key={`${d.doc}-${d.version}`}>
                <td>{humanize(d.doc)}</td>
                <td className="mono">{d.version}</td>
                <td>
                  <Status value={d.status} />
                </td>
                <td>
                  {d.locales.map((l) => (
                    <Link key={l} href={`/content/legal/${d.doc}?locale=${l}`} style={{ marginRight: 10 }}>
                      {l === 'hi' ? 'Hindi' : 'English'}
                    </Link>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

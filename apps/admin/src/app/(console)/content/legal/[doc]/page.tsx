import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { data } from '@nutrix/api';
import { Forbidden } from '@/components/Forbidden';
import { PageHead } from '@/components/PageHead';
import { authed, getMe } from '@/lib/auth/session';
import { humanize } from '@/lib/format';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'Legal document' };
const DOCS = ['privacy-notice', 'terms', 'health-disclaimer'] as const;

type Block = { heading?: string; title?: string; body?: string | string[]; paragraphs?: string[]; items?: string[] };

export default async function LegalDocPage({
  params,
  searchParams,
}: {
  params: Promise<{ doc: string }>;
  searchParams: Promise<{ locale?: string }>;
}) {
  const { doc } = await params;
  if (!(DOCS as readonly string[]).includes(doc)) notFound();
  const me = await getMe();
  if (!can(me.permissions, 'content:write')) return <Forbidden section="Content" />;
  const locale = (await searchParams).locale === 'hi' ? 'hi' : 'en';
  const res = (await authed(
    (api) =>
      api
        .GET('/v1/admin/content/legal/{doc}', {
          params: { path: { doc: doc as (typeof DOCS)[number] }, query: { locale } },
        })
        .then(data),
    `/content/legal/${doc}`,
  )) as Record<string, unknown>;
  const sections = (Array.isArray(res.sections) ? res.sections : []) as Block[];
  return (
    <>
      <PageHead
        crumbs={[
          { href: '/content', label: 'Content' },
          { href: '/content/legal', label: 'Legal documents' },
        ]}
        title={String(res.title ?? humanize(doc))}
        lede={`Version ${String(res.version ?? '—')} · ${locale === 'hi' ? 'Hindi' : 'English'} · read-only`}
        actions={
          <Link className="btn-secondary" href={`/content/legal/${doc}?locale=${locale === 'hi' ? 'en' : 'hi'}`}>
            {locale === 'hi' ? 'English' : 'Hindi'}
          </Link>
        }
      />
      <article className="card stack" lang={locale} style={{ maxWidth: 820 }}>
        {sections.length ? (
          sections.map((s, i) => (
            <section key={i} className="stack-sm">
              {s.heading || s.title ? <h2>{s.heading ?? s.title}</h2> : null}
              {[...(Array.isArray(s.body) ? s.body : s.body ? [s.body] : []), ...(s.paragraphs ?? [])].map((t, j) => (
                <p key={j}>{t}</p>
              ))}
              {s.items?.length ? (
                <ul style={{ marginLeft: 18 }}>
                  {s.items.map((t, j) => (
                    <li key={j}>{t}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))
        ) : (
          <pre className="json">{JSON.stringify(res, null, 2)}</pre>
        )}
      </article>
    </>
  );
}

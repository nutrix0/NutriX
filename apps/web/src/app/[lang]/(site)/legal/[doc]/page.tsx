import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict } from '@/i18n';
import { isLocale, type Locale } from '@/lib/locale';
import { renderMarkdown } from '@/lib/markdown';
import { publicApi } from '@/lib/public-api';
import { pageMeta } from '@/lib/seo';

export const revalidate = 3600;
export const dynamicParams = false;

const DOCS = ['privacy-notice', 'terms', 'health-disclaimer'] as const;
type Doc = (typeof DOCS)[number];

export function generateStaticParams() {
  return DOCS.map((doc) => ({ doc }));
}

const titleOf = (locale: Locale, doc: Doc) => {
  const f = getDict(locale).footer;
  return doc === 'privacy-notice' ? f.privacy : doc === 'terms' ? f.terms : f.disclaimer;
};

async function load(locale: Locale, doc: Doc) {
  try {
    const res = await publicApi(locale).GET('/v1/legal/{doc}', { params: { path: { doc } } });
    return res.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps<'/[lang]/legal/[doc]'>): Promise<Metadata> {
  const { lang, doc } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  if (!(DOCS as readonly string[]).includes(doc)) return {};
  return pageMeta(locale, `/legal/${doc}`, { title: titleOf(locale, doc as Doc) });
}

export default async function LegalPage({ params }: PageProps<'/[lang]/legal/[doc]'>) {
  const { lang, doc } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  if (!(DOCS as readonly string[]).includes(doc)) notFound();
  const d = getDict(locale);
  const data = await load(locale, doc as Doc);
  return (
    <>
      <PageHead
        title={titleOf(locale, doc as Doc)}
        lead={data ? fmt(d.legal.lastVersion, { version: data.version }) : undefined}
      />
      <div className="container page-body">
        {!data ? (
          <p className="notice notice-danger" role="alert">
            {d.legal.unavailable}
          </p>
        ) : (
          <>
            {data.status === 'draft' ? <p className="notice notice-warning reading">{d.legal.draft}</p> : null}
            <article
              className="prose"
              lang={data.locale}
              dangerouslySetInnerHTML={{ __html: renderMarkdown(data.content.replace(/^# .+$/m, '')) }}
            />
          </>
        )}
      </div>
    </>
  );
}

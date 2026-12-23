import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict } from '@/i18n';
import { getPost, postSlugs } from '@/lib/blog';
import { date } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { absoluteUrl, pageMeta } from '@/lib/seo';
import styles from '../blog.module.css';

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await postSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/blog/[slug]'>): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const post = await getPost(locale, slug);
  if (!post) return {};
  return pageMeta(locale, `/blog/${slug}`, { title: post.title, description: post.description, type: 'article' });
}

export default async function BlogPost({ params }: PageProps<'/[lang]/blog/[slug]'>) {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const post = await getPost(locale, slug);
  if (!post) notFound();
  const d = getDict(locale);
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.description,
          datePublished: post.date,
          inLanguage: locale,
          author: { '@type': 'Organization', name: 'NutriX' },
          publisher: { '@type': 'Organization', name: 'NutriX' },
          mainEntityOfPage: absoluteUrl(locale, `/blog/${slug}`),
        }}
      />
      <PageHead
        title={post.title}
        lead={post.description}
        crumbs={[{ href: localePath(locale, '/blog'), label: d.blog.title }, { label: post.title }]}
      >
        <p className={styles.meta}>
          <time dateTime={post.date}>{fmt(d.blog.published, { date: date(locale, post.date) })}</time> ·{' '}
          {fmt(d.blog.minutes, { n: post.minutes })}
        </p>
      </PageHead>
      <div className="container page-body">
        <article className="prose" dangerouslySetInnerHTML={{ __html: post.html }} />
        <aside className={`notice notice-warning ${styles.disclaimer}`}>
          <p>{d.blog.disclaimer}</p>
        </aside>
        <p>
          <Link href={localePath(locale, '/blog')}>← {d.blog.allPosts}</Link>
        </p>
      </div>
    </>
  );
}

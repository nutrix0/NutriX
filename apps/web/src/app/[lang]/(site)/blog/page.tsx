import Link from 'next/link';
import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict } from '@/i18n';
import { listPosts } from '@/lib/blog';
import { date } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { pageMeta } from '@/lib/seo';
import styles from './blog.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/blog'>): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  return pageMeta(locale, '/blog', { title: d.blog.title, description: d.blog.lead });
}

export default async function Blog({ params }: PageProps<'/[lang]/blog'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const posts = await listPosts(locale);
  return (
    <>
      <PageHead title={d.blog.title} lead={d.blog.lead} />
      <div className="container page-body">
        <ol className={styles.list}>
          {posts.map((post, i) => (
            <li key={post.slug} className={i === 0 ? styles.lead : undefined}>
              <p className={styles.meta}>
                <time dateTime={post.date}>{date(locale, post.date)}</time> · {fmt(d.blog.minutes, { n: post.minutes })}
              </p>
              <h2>
                <Link href={localePath(locale, `/blog/${post.slug}`)}>{post.title}</Link>
              </h2>
              <p className="muted">{post.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

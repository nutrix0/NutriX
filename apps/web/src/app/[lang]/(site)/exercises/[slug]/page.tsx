import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/Icon';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict, label } from '@/i18n';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { isNotFound, publicApi, type ExerciseDetail } from '@/lib/public-api';
import { absoluteUrl, describe, pageMeta } from '@/lib/seo';
import { exerciseSlugs, shouldPrerender } from '@/lib/slugs';
import styles from '../../library.module.css';

export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
  if (!shouldPrerender()) return [];
  return (await exerciseSlugs()).map((slug) => ({ slug }));
}

async function load(locale: Locale, slug: string): Promise<ExerciseDetail | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  try {
    const res = await publicApi(locale).GET('/v1/public/exercises/{idOrSlug}', {
      params: { path: { idOrSlug: slug } },
    });
    return res.data ?? null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

export async function generateMetadata({ params }: PageProps<'/[lang]/exercises/[slug]'>): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const x = await load(locale, slug);
  if (!x) return {};
  const muscles = x.primaryMuscles.map((m) => label(locale, 'muscles', m)).join(', ');
  return pageMeta(locale, `/exercises/${x.slug}`, {
    title: `${x.name} — ${muscles}`,
    description: describe(`${muscles}. ${x.instructions.join(' ')}`),
    type: 'article',
  });
}

export default async function ExercisePage({ params }: PageProps<'/[lang]/exercises/[slug]'>) {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const x = await load(locale, slug);
  if (!x) notFound();
  const d = getDict(locale);
  const e = d.exercises;
  const p = (path: string) => localePath(locale, path);
  const equipment = x.equipment.length ? x.equipment.map((q) => label(locale, 'equipment', q)) : [e.bodyweight];
  const related = (title: string, list: ExerciseDetail['alternatives']) =>
    list.length ? (
      <>
        <h2 className={styles.subhead}>{title}</h2>
        <ul className={styles.related}>
          {list.map((r) => (
            <li key={r.id}>
              <Link href={p(`/exercises/${r.slug}`)}>{r.name}</Link>
            </li>
          ))}
        </ul>
      </>
    ) : null;

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: x.name,
          inLanguage: locale,
          description: describe(x.instructions.join(' '), 300),
          tool: x.equipment.length ? equipment.map((name) => ({ '@type': 'HowToTool', name })) : undefined,
          step: x.instructions.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
          url: absoluteUrl(locale, `/exercises/${x.slug}`),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: e.title, item: absoluteUrl(locale, '/exercises') },
            { '@type': 'ListItem', position: 2, name: x.name, item: absoluteUrl(locale, `/exercises/${x.slug}`) },
          ],
        }}
      />
      <PageHead
        title={x.name}
        overline={x.primaryMuscles.map((m) => label(locale, 'muscles', m)).join(' · ')}
        crumbs={[{ href: p('/exercises'), label: e.title }, { label: x.name }]}
      />
      <div className={`container page-body ${styles.detailGrid}`}>
        <article>
          <h2 className={styles.subhead}>{e.instructions}</h2>
          <ol className={styles.steps}>
            {x.instructions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {x.cues.length ? (
            <>
              <h2 className={styles.subhead}>{e.cues}</h2>
              <ul className={styles.bullets}>
                {x.cues.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          ) : null}
          {x.commonMistakes.length ? (
            <>
              <h2 className={styles.subhead}>{e.mistakes}</h2>
              <ul className={styles.bullets}>
                {x.commonMistakes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          ) : null}
          {related(e.regressions, x.regressions)}
          {related(e.progressions, x.progressions)}
          {related(e.alternatives, x.alternatives)}
          <p className="notice notice-warning">
            <Icon name="info" />
            <span>{e.safety}</span>
          </p>
          <section className={styles.cta} aria-labelledby="cta-title">
            <h2 id="cta-title">{e.ctaTitle}</h2>
            <p>{e.ctaBody}</p>
            <Link href={p('/register')} className="btn btn-accent">
              {d.common.createAccount}
            </Link>
          </section>
        </article>
        <aside className={`card ${styles.facts}`} aria-label={x.name}>
          <dl>
            <div>
              <dt>{e.primary}</dt>
              <dd>{x.primaryMuscles.map((m) => label(locale, 'muscles', m)).join(', ')}</dd>
            </div>
            {x.secondaryMuscles.length ? (
              <div>
                <dt>{e.secondary}</dt>
                <dd>{x.secondaryMuscles.map((m) => label(locale, 'muscles', m)).join(', ')}</dd>
              </div>
            ) : null}
            <div>
              <dt>{e.equipment}</dt>
              <dd>{equipment.join(', ')}</dd>
            </div>
            <div>
              <dt>{e.where}</dt>
              <dd>{x.location.map((l) => label(locale, 'locations', l)).join(', ')}</dd>
            </div>
            <div>
              <dt>{fmt(e.difficulty, { n: x.difficulty })}</dt>
              <dd className={styles.difficulty} aria-hidden="true">
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className={i < x.difficulty ? styles.dotOn : styles.dot} />
                ))}
              </dd>
            </div>
            <div>
              <dt>{e.type}</dt>
              <dd>
                {e.mechanics[x.mechanics as keyof typeof e.mechanics] ?? x.mechanics} ·{' '}
                {e.impact[x.impact as keyof typeof e.impact] ?? x.impact}
              </dd>
            </div>
          </dl>
          {x.media.imageUrls.length === 0 && !x.media.videoUrl ? <p className="muted">{e.noMedia}</p> : null}
        </aside>
      </div>
    </>
  );
}

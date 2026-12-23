import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { FoodFacts } from '@/components/food/FoodFacts';
import { NutritionTable, nutritionLd } from '@/components/food/NutritionTable';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { foodSummary } from '@/components/food/summary';
import { getDict, label } from '@/i18n';
import { num } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { isNotFound, publicApi, type FoodDetail } from '@/lib/public-api';
import { absoluteUrl, describe, pageMeta } from '@/lib/seo';
import { foodSlugs, shouldPrerender } from '@/lib/slugs';
import styles from '../../library.module.css';

export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
  if (!shouldPrerender()) return [];
  return (await foodSlugs('food')).map((slug) => ({ slug }));
}

async function load(locale: Locale, slug: string): Promise<FoodDetail | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  try {
    const res = await publicApi(locale).GET('/v1/public/foods/{idOrSlug}', { params: { path: { idOrSlug: slug } } });
    return res.data ?? null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

export async function generateMetadata({ params }: PageProps<'/[lang]/foods/[slug]'>): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const food = await load(locale, slug);
  if (!food) return {};
  const d = getDict(locale);
  return pageMeta(locale, `/foods/${food.slug}`, {
    title: `${food.name} — ${d.foods.title}`,
    description: describe(foodSummary(locale, food)),
    type: 'article',
  });
}

export default async function FoodPage({ params }: PageProps<'/[lang]/foods/[slug]'>) {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const food = await load(locale, slug);
  if (!food) notFound();
  if (food.kind === 'recipe') permanentRedirect(localePath(locale, `/recipes/${food.slug}`));
  const d = getDict(locale);
  const f = d.foods;
  const p = (path: string) => localePath(locale, path);
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          ...nutritionLd(food),
          name: food.name,
          url: absoluteUrl(locale, `/foods/${food.slug}`),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: f.title, item: absoluteUrl(locale, '/foods') },
            { '@type': 'ListItem', position: 2, name: food.name, item: absoluteUrl(locale, `/foods/${food.slug}`) },
          ],
        }}
      />
      <PageHead
        title={food.name}
        overline={label(locale, 'categories', food.category)}
        lead={foodSummary(locale, food)}
        crumbs={[{ href: p('/foods'), label: f.title }, { label: food.name }]}
      />
      <div className={`container page-body ${styles.detailGrid}`}>
        <article>
          <NutritionTable locale={locale} food={food} caption={f.perServing + ' · ' + f.per100g} />
          {food.servings.length > 1 ? (
            <>
              <h2 className={styles.subhead}>{f.servings}</h2>
              <ul className={styles.servings}>
                {food.servings.map((s) => (
                  <li key={s.key}>
                    <span>
                      {s.label} <span className="muted">({num(locale, s.grams)} g)</span>
                    </span>
                    <span className="num">
                      {num(locale, s.nutrients.kcal)} kcal · {num(locale, s.nutrients.proteinG, 1)} g
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {food.aliases.length ? <p className="muted">{food.aliases.join(' · ')}</p> : null}
          <p className={styles.factNote}>{f.disclaimer}</p>
          <section className={styles.cta} aria-labelledby="cta-title">
            <h2 id="cta-title">{f.ctaTitle}</h2>
            <p>{f.ctaBody}</p>
            <Link href={p('/register')} className="btn btn-accent">
              {d.common.createAccount}
            </Link>
          </section>
        </article>
        <FoodFacts locale={locale} food={food} />
      </div>
    </>
  );
}

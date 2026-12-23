import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FoodFacts } from '@/components/food/FoodFacts';
import { NutritionTable, nutritionLd } from '@/components/food/NutritionTable';
import { foodSummary } from '@/components/food/summary';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict, label } from '@/i18n';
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
  return (await foodSlugs('recipe')).map((slug) => ({ slug }));
}

async function load(locale: Locale, slug: string): Promise<FoodDetail | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  try {
    const res = await publicApi(locale).GET('/v1/public/recipes/{idOrSlug}', { params: { path: { idOrSlug: slug } } });
    return res.data?.recipe ? res.data : null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

const DIET_LD: Record<string, string | undefined> = {
  vegan: 'https://schema.org/VeganDiet',
  vegetarian: 'https://schema.org/VegetarianDiet',
};

export async function generateMetadata({ params }: PageProps<'/[lang]/recipes/[slug]'>): Promise<Metadata> {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const food = await load(locale, slug);
  if (!food) return {};
  return pageMeta(locale, `/recipes/${food.slug}`, {
    title: food.name,
    description: describe(foodSummary(locale, food)),
    type: 'article',
  });
}

export default async function RecipePage({ params }: PageProps<'/[lang]/recipes/[slug]'>) {
  const { lang, slug } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const food = await load(locale, slug);
  if (!food?.recipe) notFound();
  const recipe = food.recipe;
  const d = getDict(locale);
  const f = d.foods;
  const p = (path: string) => localePath(locale, path);
  const cuisines = recipe.cuisines.map((c) => label(locale, 'cuisines', c));
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Recipe',
          name: food.name,
          inLanguage: locale,
          url: absoluteUrl(locale, `/recipes/${food.slug}`),
          description: describe(foodSummary(locale, food)),
          recipeCuisine: cuisines.join(', ') || undefined,
          prepTime: `PT${recipe.prepMinutes}M`,
          totalTime: `PT${recipe.prepMinutes}M`,
          recipeYield: `${Math.round(recipe.yieldServings * 10) / 10}`,
          recipeIngredient: recipe.ingredients.map((i) => `${i.grams} g ${i.name}`),
          recipeInstructions: recipe.steps.map((text) => ({ '@type': 'HowToStep', text })),
          suitableForDiet: DIET_LD[food.dietType],
          nutrition: nutritionLd(food),
        }}
      />
      <PageHead
        title={food.name}
        overline={[f.dishOf, ...cuisines].join(' · ')}
        lead={foodSummary(locale, food)}
        crumbs={[{ href: p('/foods'), label: f.title }, { label: food.name }]}
      />
      <div className={`container page-body ${styles.detailGrid}`}>
        <article>
          <NutritionTable locale={locale} food={food} caption={f.perServing + ' · ' + f.per100g} />
          <h2 className={styles.subhead}>{f.ingredients}</h2>
          <ul className={styles.servings}>
            {recipe.ingredients.map((i) => (
              <li key={i.foodId}>
                <Link href={p(`/foods/${i.slug}`)}>
                  {i.name}
                  {i.optional ? <span className="muted"> ({f.optional})</span> : null}
                </Link>
                <span className="num">{num(locale, i.grams)} g</span>
              </li>
            ))}
          </ul>
          <h2 className={styles.subhead}>{f.method}</h2>
          <ol className={styles.steps}>
            {recipe.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className={styles.factNote}>{f.disclaimer}</p>
          <section className={styles.cta} aria-labelledby="cta-title">
            <h2 id="cta-title">{f.ctaTitle}</h2>
            <p>{f.ctaBody}</p>
            <Link href={p('/register')} className="btn btn-accent">
              {d.common.createAccount}
            </Link>
          </section>
        </article>
        <div>
          <aside className={`card ${styles.recipeCard}`} aria-label={f.prep}>
            <dl className={styles.recipeFacts}>
              <div>
                <dt>{f.prep}</dt>
                <dd>{fmt(f.prepTime, { n: recipe.prepMinutes })}</dd>
              </div>
              <div>
                <dt>{f.yield}</dt>
                <dd>
                  {fmt(f.yieldValue, {
                    n: num(locale, recipe.yieldServings, 1),
                    grams: num(locale, recipe.cookedYieldGrams),
                  })}
                </dd>
              </div>
            </dl>
          </aside>
          <FoodFacts locale={locale} food={food} />
        </div>
      </div>
    </>
  );
}

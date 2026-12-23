import Link from 'next/link';
import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { fmt, getDict, label } from '@/i18n';
import { num } from '@/lib/format';
import { itemHref } from '@/lib/links';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { publicApi, type FoodSummary } from '@/lib/public-api';
import { pageMeta } from '@/lib/seo';
import { libraryStats } from '@/lib/stats';
import styles from '../library.module.css';

const CATEGORIES = [
  'cereal',
  'millet',
  'pulse',
  'vegetable',
  'leafy_vegetable',
  'root_tuber',
  'fruit',
  'dairy',
  'egg',
  'meat',
  'poultry',
  'fish',
  'seafood',
  'nut_seed',
  'oil_fat',
  'sugar_sweet',
  'spice_condiment',
  'beverage',
  'packaged',
] as const;
type Category = (typeof CATEGORIES)[number];

export async function generateMetadata({ params, searchParams }: PageProps<'/[lang]/foods'>): Promise<Metadata> {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const filtered = Boolean(sp.q || sp.kind || sp.category || sp.cursor);
  return pageMeta(locale, '/foods', { title: d.foods.title, description: d.foods.leadNoCount, noindex: filtered });
}

export default async function Foods({ params, searchParams }: PageProps<'/[lang]/foods'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const f = d.foods;
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 60) : '';
  const kind = sp.kind === 'food' || sp.kind === 'recipe' ? sp.kind : undefined;
  const category =
    typeof sp.category === 'string' && (CATEGORIES as readonly string[]).includes(sp.category)
      ? (sp.category as Category)
      : undefined;
  const cursor = typeof sp.cursor === 'string' && sp.cursor.length <= 10 ? sp.cursor : undefined;

  let items: FoodSummary[] = [];
  let total = 0;
  let nextCursor: string | null = null;
  let failed = false;
  try {
    const res = await publicApi(locale).GET('/v1/public/foods', {
      params: { query: { limit: 60, q: q || undefined, kind, category, cursor } },
    });
    items = res.data?.items ?? [];
    total = res.data?.total ?? 0;
    nextCursor = res.data?.nextCursor ?? null;
  } catch {
    failed = true;
  }
  const stats = await libraryStats(locale);
  const base = localePath(locale, '/foods');
  const nextHref = nextCursor
    ? `${base}?${new URLSearchParams({ ...(q ? { q } : {}), ...(kind ? { kind } : {}), ...(category ? { category } : {}), cursor: nextCursor })}`
    : null;

  return (
    <>
      <PageHead title={f.title} lead={stats.foods ? fmt(f.lead, { count: stats.foods }) : f.leadNoCount} />
      <div className="container page-body">
        <form
          method="get"
          action={base}
          className={`${styles.filters} ${styles.searchRow}`}
          role="search"
          aria-label={f.title}
        >
          <div className="field">
            <label htmlFor="q">{f.searchLabel}</label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder={f.searchPlaceholder}
              maxLength={60}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="kind">{f.kindAll}</label>
            <select id="kind" name="kind" defaultValue={kind ?? ''}>
              <option value="">{f.kindAll}</option>
              <option value="food">{f.kindFood}</option>
              <option value="recipe">{f.kindRecipe}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="category">{f.category}</label>
            <select id="category" name="category" defaultValue={category ?? ''}>
              <option value="">{f.anyCategory}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {label(locale, 'categories', c)}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.filterActions}>
            <button type="submit" className="btn btn-primary">
              {d.common.search}
            </button>
            {q || kind || category ? (
              <Link href={base} className="btn btn-ghost">
                {d.common.clear}
              </Link>
            ) : null}
          </div>
        </form>

        {failed ? (
          <p className="notice notice-danger" role="alert">
            {d.common.unavailableBody}
          </p>
        ) : items.length === 0 ? (
          <p className="notice">{f.none}</p>
        ) : (
          <>
            <p className={styles.count} aria-live="polite">
              {fmt(f.results, { count: total })}
            </p>
            <ul className={styles.cards}>
              {items.map((x) => (
                <li key={x.id}>
                  <Link href={itemHref(locale, x)} className={styles.cardLink}>
                    <span className={styles.cardTitle}>{x.name}</span>
                    <span className={styles.cardMeta}>
                      {x.kind === 'recipe' ? f.dishOf : label(locale, 'categories', x.category)} · {x.serving.label}
                    </span>
                    <span className={styles.cardTags}>
                      <span className={styles.numbers}>
                        {num(locale, x.perServing.kcal)} kcal · {num(locale, x.perServing.proteinG, 1)} g{' '}
                        {label(locale, 'macros', 'protein').toLowerCase()}
                      </span>
                      <span className="pill">{label(locale, 'diet', x.dietType)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {nextHref ? (
              <p className={styles.more}>
                <Link href={nextHref} className="btn btn-secondary" rel="next">
                  {f.loadMore}
                </Link>
              </p>
            ) : null}
          </>
        )}
        <p className={styles.factNote}>{f.disclaimer}</p>
      </div>
    </>
  );
}

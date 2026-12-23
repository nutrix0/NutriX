import type { MetadataRoute } from 'next';
import { LOCALES, localePath } from './locale';

export interface SitemapContent {
  exercises: { slug: string; updatedAt: string | null }[];
  foods: { slug: string; updatedAt: string | null }[];
  recipes: { slug: string; updatedAt: string | null }[];
  posts: { slug: string; date: string }[];
}

/** Public pages that aren't generated from content. */
export const STATIC_PAGES = [
  '/',
  '/features',
  '/pricing',
  '/exercises',
  '/foods',
  '/blog',
  '/legal/privacy-notice',
  '/legal/terms',
  '/legal/health-disclaimer',
  '/delete-account',
];

/**
 * One entry per page and language, each listing its other-language alternate, so search engines
 * show the English or Hindi page to the right people.
 */
export function buildSitemap(siteUrl: string, content: SitemapContent): MetadataRoute.Sitemap {
  const base = siteUrl.replace(/\/$/, '');
  const url = (locale: (typeof LOCALES)[number], path: string) => {
    const p = localePath(locale, path);
    return p === '/' ? `${base}/` : `${base}${p}`;
  };
  const entry = (
    path: string,
    lastModified: string | null,
    priority: number,
    changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly',
  ) =>
    LOCALES.map((locale) => ({
      url: url(locale, path),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency,
      priority,
      alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, url(l, path)])) },
    }));
  return [
    ...STATIC_PAGES.flatMap((p) => entry(p, null, p === '/' ? 1 : 0.7, p.startsWith('/legal') ? 'yearly' : 'weekly')),
    ...content.exercises.flatMap((x) => entry(`/exercises/${x.slug}`, x.updatedAt, 0.6, 'monthly')),
    ...content.foods.flatMap((x) => entry(`/foods/${x.slug}`, x.updatedAt, 0.6, 'monthly')),
    ...content.recipes.flatMap((x) => entry(`/recipes/${x.slug}`, x.updatedAt, 0.6, 'monthly')),
    ...content.posts.flatMap((x) => entry(`/blog/${x.slug}`, x.date, 0.5, 'yearly')),
  ];
}

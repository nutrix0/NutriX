import 'server-only';
import type { Locale } from './locale';
import { publicApi } from './public-api';

const MAX_PAGES = 40;

/**
 * Every public exercise slug, paging through the API (100 at a time). Used by the sitemap and to
 * prerender detail pages. Returns [] if the API can't be reached (e.g. a CI build without it): pages
 * are then rendered on first request and cached (ISR).
 */
export async function exerciseSlugs(locale: Locale = 'en'): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  try {
    for (let i = 0; i < MAX_PAGES; i++) {
      const res = await publicApi(locale).GET('/v1/public/exercises', { params: { query: { limit: 100, cursor } } });
      out.push(...(res.data?.items ?? []).map((x) => x.slug));
      cursor = res.data?.nextCursor ?? undefined;
      if (!cursor) break;
    }
  } catch {
    return [];
  }
  return out;
}

/** Every public food or recipe slug (by kind). */
export async function foodSlugs(kind: 'food' | 'recipe', locale: Locale = 'en'): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  try {
    for (let i = 0; i < MAX_PAGES; i++) {
      const res = await publicApi(locale).GET('/v1/public/foods', { params: { query: { limit: 100, kind, cursor } } });
      out.push(...(res.data?.items ?? []).map((x) => x.slug));
      cursor = res.data?.nextCursor ?? undefined;
      if (!cursor) break;
    }
  } catch {
    return [];
  }
  return out;
}

/**
 * Detail pages (≈1,200 exercises, foods and recipes in two languages) are rendered on first request
 * and then cached (ISR), so builds don't depend on the API or trip its public rate limit. Set
 * `PRERENDER_CONTENT=1` to render them all at build time instead (raise the API rate limit for the
 * build machine first).
 */
export const shouldPrerender = () => process.env.PRERENDER_CONTENT === '1';

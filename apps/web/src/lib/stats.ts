import 'server-only';
import type { Locale } from './locale';
import { publicApi } from './public-api';

/** Library sizes for marketing copy, from the live API (cached); null if it can't be reached. */
export async function libraryStats(locale: Locale): Promise<{ exercises: number | null; foods: number | null }> {
  const api = publicApi(locale);
  const [exercises, foods] = await Promise.all([
    api
      .GET('/v1/public/exercises', { params: { query: { limit: 1 } } })
      .then((r) => r.data?.total ?? null)
      .catch(() => null),
    api
      .GET('/v1/public/foods', { params: { query: { limit: 1 } } })
      .then((r) => r.data?.total ?? null)
      .catch(() => null),
  ]);
  return { exercises, foods };
}

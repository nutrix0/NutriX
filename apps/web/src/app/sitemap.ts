import type { MetadataRoute } from 'next';
import { listPosts } from '@/lib/blog';
import { env } from '@/lib/env';
import { publicApi } from '@/lib/public-api';
import { buildSitemap } from '@/lib/sitemap';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [res, posts] = await Promise.all([
    publicApi('en')
      .GET('/v1/public/sitemap')
      .then((r) => r.data ?? null)
      .catch(() => null),
    listPosts('en'),
  ]);
  return buildSitemap(env.siteUrl, {
    exercises: res?.exercises ?? [],
    foods: res?.foods ?? [],
    recipes: res?.recipes ?? [],
    posts: posts.map((p) => ({ slug: p.slug, date: p.date })),
  });
}

import type { Metadata } from 'next';
import { getDict } from '@/i18n';
import { env } from './env';
import { localePath, type Locale } from './locale';

/** Absolute URL of a public path in a locale. */
export const absoluteUrl = (locale: Locale, path: string) => `${env.siteUrl}${localePath(locale, path)}`;

/**
 * Title, description, canonical URL, hreflang alternates and OpenGraph for a public page. `path` is
 * the locale-free path (`/foods/almonds`).
 */
export function pageMeta(
  locale: Locale,
  path: string,
  opts: { title?: string; description?: string; type?: 'website' | 'article'; noindex?: boolean } = {},
): Metadata {
  const d = getDict(locale);
  const description = opts.description ?? d.meta.description;
  const url = absoluteUrl(locale, path);
  return {
    title: opts.title ?? { absolute: d.meta.defaultTitle },
    description,
    alternates: {
      canonical: url,
      languages: { en: absoluteUrl('en', path), hi: absoluteUrl('hi', path), 'x-default': absoluteUrl('en', path) },
    },
    openGraph: {
      type: opts.type ?? 'website',
      siteName: d.meta.siteName,
      title: opts.title ?? d.meta.defaultTitle,
      description,
      url,
      locale: locale === 'hi' ? 'hi_IN' : 'en_IN',
      alternateLocale: locale === 'hi' ? ['en_IN'] : ['hi_IN'],
    },
    twitter: { card: 'summary', title: opts.title ?? d.meta.defaultTitle, description },
    ...(opts.noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

/** Plain-text description from longer copy (≤ 160 characters, cut at a word). */
export function describe(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

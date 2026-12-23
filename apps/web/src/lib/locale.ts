/** Locales and URL helpers. English is served unprefixed (`/foods`), Hindi under `/hi` (`/hi/foods`). */
export const LOCALES = ['en', 'hi'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const isLocale = (value: string | undefined | null): value is Locale => value === 'en' || value === 'hi';

/** Public path for `path` (starting with `/`) in `locale`. */
export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) return clean;
  return clean === '/' ? '/hi' : `/hi${clean}`;
}

/** Splits a public pathname into its locale and the locale-free path. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  if (pathname === '/hi' || pathname.startsWith('/hi/')) {
    return { locale: 'hi', path: pathname.slice(3) || '/' };
  }
  return { locale: 'en', path: pathname || '/' };
}

/** BCP 47 tag used for number and date formatting. */
export const intlLocale = (locale: Locale) => (locale === 'hi' ? 'hi-IN' : 'en-IN');

/** Configuration. `NUTRIX_API_URL` is read on the server only; the browser never calls the API. */
const trim = (url: string) => url.replace(/\/+$/, '');

export const env = {
  apiUrl: trim(process.env.NUTRIX_API_URL ?? 'http://localhost:4000'),
  siteUrl: trim(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  appUrl: trim(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:8081'),
  /** Public support address, shown where someone can't use in-app support (e.g. a suspended account). */
  supportEmail: (process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '').trim(),
  isProd: process.env.NODE_ENV === 'production',
};

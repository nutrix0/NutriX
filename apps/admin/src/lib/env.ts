/** Configuration. `NUTRIX_API_URL` is read on the server only; the browser never calls the API. */
const trim = (url: string) => url.replace(/\/+$/, '');

export const env = {
  apiUrl: trim(process.env.NUTRIX_API_URL ?? 'http://localhost:4000'),
  siteUrl: trim(process.env.ADMIN_SITE_URL ?? 'http://localhost:3001'),
  isProd: process.env.NODE_ENV === 'production',
};

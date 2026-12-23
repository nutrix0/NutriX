import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, REFRESH_COOKIE, clearedCookies, tokenCookies } from '@/lib/auth/cookies';
import { refreshTokens } from '@/lib/auth/refresh';
import { env } from '@/lib/env';
import { localePath, splitLocale } from '@/lib/locale';

/** Pages that only make sense signed out; a signed-in visitor goes to the dashboard instead. */
const SIGNED_OUT_ONLY = ['/login', '/register'];

const isDashboard = (path: string) => path === '/app' || path.startsWith('/app/');

/**
 * 1. Locales: English is unprefixed (`/foods`) and served from the `/en` tree by a rewrite; Hindi
 *    lives under `/hi`. `/en/...` redirects to the unprefixed URL so each page has one address.
 * 2. Sessions: before a dashboard request renders, an expired access token is exchanged for a new
 *    one (the refresh token never leaves the server), so pages always see a usable token.
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname === '/en' || pathname.startsWith('/en/')) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }

  const { locale, path } = splitLocale(pathname);
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  let setCookies: ReturnType<typeof tokenCookies> = [];

  if (isDashboard(path) && !access) {
    const toLogin = () => {
      const url = req.nextUrl.clone();
      url.pathname = localePath(locale, '/login');
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      const res = NextResponse.redirect(url);
      for (const c of clearedCookies(env.isProd)) res.cookies.set(c.name, c.value, c.options);
      return res;
    };
    if (!refresh) return toLogin();
    const result = await refreshTokens(refresh, {
      apiUrl: env.apiUrl,
      clientIp: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip'),
      userAgent: req.headers.get('user-agent'),
      locale,
    });
    if (result.kind === 'invalid') return toLogin();
    if (result.kind === 'ok') {
      setCookies = tokenCookies(result.tokens, { secure: env.isProd });
      // Let this request's render see the new tokens too.
      for (const c of setCookies) req.cookies.set(c.name, c.value);
    }
    // 'unavailable': render anyway; the page shows that the service can't be reached.
  }

  if (SIGNED_OUT_ONLY.includes(path) && refresh) {
    const url = req.nextUrl.clone();
    url.pathname = localePath(locale, '/app');
    url.search = '';
    return NextResponse.redirect(url);
  }

  let res: NextResponse;
  if (locale === 'en') {
    const url = req.nextUrl.clone();
    url.pathname = `/en${pathname === '/' ? '' : pathname}`;
    res = NextResponse.rewrite(url, { request: { headers: req.headers } });
  } else {
    res = NextResponse.next({ request: { headers: req.headers } });
  }
  for (const c of setCookies) res.cookies.set(c.name, c.value, c.options);
  if (isDashboard(path)) res.headers.set('Cache-Control', 'private, no-store');
  return res;
}

export const config = {
  // Everything except Next internals and files with an extension (robots.txt, sitemap.xml, images).
  matcher: ['/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)'],
};

import { NextResponse, type NextRequest } from 'next/server';
import { clearedCookies, cookieNames, safeNext, tokenCookies } from '@/lib/auth/cookies';
import { refreshTokens } from '@/lib/auth/refresh';
import { env } from '@/lib/env';

/** Pages reachable without a staff session. */
const PUBLIC = ['/login', '/invite', '/session-ended'];
const isPublic = (path: string) => PUBLIC.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Every console page needs a staff session. Before a page renders, an expired access token is
 * exchanged for a new one (the refresh token never leaves the server), so pages see a usable token.
 * Whether that session is an MFA-verified admin session is the API's call: pages handle its 401s.
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const names = cookieNames(env.isProd);
  if (isPublic(pathname)) return NextResponse.next();

  const access = req.cookies.get(names.access)?.value;
  const refresh = req.cookies.get(names.refresh)?.value;
  if (access) return NextResponse.next();

  const toLogin = () => {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(safeNext(pathname + search))}`;
    const res = NextResponse.redirect(url);
    for (const c of clearedCookies(env.isProd)) res.cookies.set(c.name, c.value, c.options);
    return res;
  };
  if (!refresh) return toLogin();
  const result = await refreshTokens(refresh, {
    apiUrl: env.apiUrl,
    clientIp: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip'),
    userAgent: req.headers.get('user-agent'),
    locale: 'en',
  });
  if (result.kind === 'invalid') return toLogin();
  if (result.kind !== 'ok') return NextResponse.next(); // API unreachable: the page shows that.
  const cookies = tokenCookies(result.tokens, { secure: env.isProd });
  for (const c of cookies) req.cookies.set(c.name, c.value);
  const res = NextResponse.next({ request: { headers: req.headers } });
  for (const c of cookies) res.cookies.set(c.name, c.value, c.options);
  return res;
}

export const config = {
  matcher: ['/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)'],
};

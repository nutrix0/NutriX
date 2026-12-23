import 'server-only';
import { ApiError, createApi, type NutrixClient, type Tokens, type TokenStore } from '@nutrix/api';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { env } from '@/lib/env';
import { localePath, type Locale } from '@/lib/locale';
import { ACCESS_COOKIE, REFRESH_COOKIE, clearedCookies, tokenCookies } from './cookies';
import { refreshTokens } from './refresh';

/** The address of the person's browser, as reported by the hosting proxy (if any). */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || h.get('x-real-ip') || null;
}

/** Writes cookies when allowed (server actions, route handlers); a no-op while rendering a page. */
async function trySetCookies(specs: ReturnType<typeof tokenCookies>) {
  const jar = await cookies();
  try {
    for (const c of specs) jar.set(c.name, c.value, c.options);
  } catch {
    // Server Components can't set cookies. The proxy refreshes before rendering, so this only
    // happens if a token expires during the render; the next request refreshes again.
  }
}

export async function saveSession(tokens: Tokens) {
  await trySetCookies(tokenCookies(tokens, { secure: env.isProd }));
}

export async function clearSession() {
  await trySetCookies(clearedCookies(env.isProd));
}

/** Fetch for server-side API calls: never cached, and forwards the browser's address and agent. */
function serverFetch(ip: string | null, userAgent: string | null): typeof fetch {
  return (input, init) => {
    const req = new Request(input, init);
    if (ip) req.headers.set('X-Forwarded-For', ip);
    if (userAgent) req.headers.set('User-Agent', userAgent);
    // Lets the API's audit trail record that privacy actions came from the website.
    req.headers.set('X-Client-Platform', 'web');
    return fetch(req, { cache: 'no-store' });
  };
}

/**
 * Typed API client for the signed-in person, backed by the session cookies. Tokens stay on the
 * server: the browser only ever holds the httpOnly cookies.
 */
export async function sessionApi(locale: Locale): Promise<NutrixClient> {
  const jar = await cookies();
  const h = await headers();
  const ip = await clientIp();
  const userAgent = h.get('user-agent');
  let access = jar.get(ACCESS_COOKIE)?.value ?? null;
  const store: TokenStore = {
    getAccessToken: () => access,
    getRefreshToken: async () => jar.get(REFRESH_COOKIE)?.value ?? null,
    save: async (tokens) => {
      access = tokens.accessToken;
      await saveSession(tokens);
    },
    clear: async () => {
      access = null;
      await clearSession();
    },
  };
  // Refreshes go through the single-flight helper, so a page and its parallel requests never present
  // the same (rotating) refresh token twice.
  return createApi({
    baseUrl: env.apiUrl,
    tokens: store,
    locale: () => locale,
    fetch: serverFetch(ip, userAgent),
    device: { platform: 'web' },
    exchangeRefreshToken: async (rt) => {
      const result = await refreshTokens(rt, { apiUrl: env.apiUrl, clientIp: ip, userAgent, locale });
      return result.kind === 'ok' ? result.tokens : result.kind;
    },
  });
}

/** Anonymous client for public endpoints called from actions (login, register, deletion requests). */
export async function anonymousApi(locale: Locale): Promise<NutrixClient> {
  const h = await headers();
  return createApi({
    baseUrl: env.apiUrl,
    tokens: {
      getAccessToken: () => null,
      getRefreshToken: async () => null,
      save: async () => {},
      clear: async () => {},
    },
    locale: () => locale,
    fetch: serverFetch(await clientIp(), h.get('user-agent')),
  });
}

/** True when the request carries a session (it may still turn out to be expired or revoked). */
export async function hasSession(): Promise<boolean> {
  const jar = await cookies();
  return Boolean(jar.get(REFRESH_COOKIE)?.value);
}

/**
 * Runs an API call for a dashboard page. A 401 that survived refreshing means the session ended:
 * send the person to sign in. Other errors propagate to the route's error boundary.
 */
export async function authed<T>(locale: Locale, call: (api: NutrixClient) => Promise<T>, next = '/app'): Promise<T> {
  const api = await sessionApi(locale);
  try {
    return await call(api);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      // A route handler clears the cookies (pages can't), then sends the person to sign in.
      redirect(`${localePath(locale, '/app/session-ended')}?next=${encodeURIComponent(localePath(locale, next))}`);
    }
    throw err;
  }
}

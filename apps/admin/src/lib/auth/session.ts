import 'server-only';
import { ApiError, createApi, data, type NutrixClient, type Tokens, type TokenStore } from '@nutrix/api';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { env } from '@/lib/env';
import { clearedCookies, cookieNames, mfaCookie, tokenCookies, type CookieSpec } from './cookies';
import { refreshTokens } from './refresh';

export const names = cookieNames(env.isProd);

/** The staff member's browser address, as reported by the hosting proxy (if any). */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || null;
}

/** Writes cookies when allowed (server actions, route handlers); a no-op while rendering a page. */
async function trySet(specs: CookieSpec[]) {
  const jar = await cookies();
  try {
    for (const c of specs) jar.set(c.name, c.value, c.options);
  } catch {
    // Server Components can't set cookies; the proxy refreshes before rendering.
  }
}

export const saveSession = (tokens: Tokens) => trySet(tokenCookies(tokens, { secure: env.isProd }));
export const clearSession = () => trySet(clearedCookies(env.isProd));
export const saveMfaToken = (token: string) => trySet([mfaCookie(token, env.isProd)]);
export const clearMfaToken = () =>
  trySet([{ ...mfaCookie('', env.isProd), options: { ...mfaCookie('', env.isProd).options, maxAge: 0 } }]);
export async function mfaToken(): Promise<string | null> {
  return (await cookies()).get(names.mfa)?.value ?? null;
}

/** Server-side fetch: never cached; forwards the staff member's address and agent for the audit log. */
function serverFetch(ip: string | null, userAgent: string | null): typeof fetch {
  return (input, init) => {
    const req = new Request(input, init);
    if (ip) req.headers.set('X-Forwarded-For', ip);
    if (userAgent) req.headers.set('User-Agent', userAgent);
    req.headers.set('X-Client-Platform', 'web');
    return fetch(req, { cache: 'no-store' });
  };
}

/** Typed API client for the signed-in staff member, backed by the httpOnly cookies. */
export async function sessionApi(): Promise<NutrixClient> {
  const jar = await cookies();
  const h = await headers();
  const ip = await clientIp();
  const userAgent = h.get('user-agent');
  let access = jar.get(names.access)?.value ?? null;
  const store: TokenStore = {
    getAccessToken: () => access,
    getRefreshToken: async () => jar.get(names.refresh)?.value ?? null,
    save: async (tokens) => {
      access = tokens.accessToken;
      await saveSession(tokens);
    },
    clear: async () => {
      access = null;
      await clearSession();
    },
  };
  return createApi({
    baseUrl: env.apiUrl,
    tokens: store,
    locale: () => 'en',
    fetch: serverFetch(ip, userAgent),
    device: { platform: 'web', model: 'NutriX admin' },
    exchangeRefreshToken: async (rt) => {
      const result = await refreshTokens(rt, { apiUrl: env.apiUrl, clientIp: ip, userAgent, locale: 'en' });
      return result.kind === 'ok' ? result.tokens : result.kind;
    },
  });
}

/** Anonymous client for the sign-in steps and invitation acceptance. */
export async function anonymousApi(): Promise<NutrixClient> {
  const h = await headers();
  return createApi({
    baseUrl: env.apiUrl,
    tokens: {
      getAccessToken: () => null,
      getRefreshToken: async () => null,
      save: async () => {},
      clear: async () => {},
    },
    locale: () => 'en',
    fetch: serverFetch(await clientIp(), h.get('user-agent')),
  });
}

/** API errors that mean "this browser has no usable staff session any more". */
export const SIGNED_OUT_CODES = [
  'MFA_REQUIRED',
  'ADMIN_SESSION_EXPIRED',
  'UNAUTHORIZED',
  'TOKEN_EXPIRED',
  'INVALID_TOKEN',
];

export function isSignedOutError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401;
}

/** Why the session ended, for the sign-in page's banner. */
export function signedOutReason(err: ApiError): 'expired' | 'mfa' | 'signed_out' {
  if (err.code === 'ADMIN_SESSION_EXPIRED') return 'expired';
  if (err.code === 'MFA_REQUIRED') return 'mfa';
  return 'signed_out';
}

/**
 * Runs API calls for a page. A 401 after refreshing means the admin session is over (idle 30 min,
 * 8 h absolute, revoked, or a non-MFA token): a route handler clears the cookies and sends the person
 * to sign in, coming back here afterwards. Other errors go to the error boundary.
 */
export async function authed<T>(call: (api: NutrixClient) => Promise<T>, next = '/'): Promise<T> {
  const api = await sessionApi();
  try {
    return await call(api);
  } catch (err) {
    if (isSignedOutError(err)) {
      redirect(`/session-ended?reason=${signedOutReason(err as ApiError)}&next=${encodeURIComponent(next)}`);
    }
    throw err;
  }
}

export type Me = Awaited<ReturnType<typeof fetchMe>>;
async function fetchMe(api: NutrixClient) {
  return data(await api.GET('/v1/admin/me'));
}

/** The signed-in staff member (role, permissions, session limits), once per request. */
export const getMe = cache(async (next = '/') => authed(fetchMe, next));

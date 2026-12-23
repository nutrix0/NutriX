import type { TokenPair } from './cookies';

export type RefreshResult =
  | { kind: 'ok'; tokens: TokenPair }
  /** The server rejected the refresh token: the session is over. */
  | { kind: 'invalid' }
  /** The API couldn't be reached or failed; keep the cookies and try again later. */
  | { kind: 'unavailable' };

export interface RefreshOptions {
  apiUrl: string;
  fetch?: typeof fetch;
  /** The browser's address, forwarded so the API's rate limits and session list see the person. */
  clientIp?: string | null;
  userAgent?: string | null;
  locale?: string;
  now?: () => number;
}

/**
 * Refresh tokens rotate and the API revokes the whole session if an old one is used twice. A page
 * load can fire several requests at once (document, prefetches, downloads), each carrying the same
 * expired access token, so refreshes are single-flight per refresh token and the result is kept for
 * a short while: the second request gets the same new tokens instead of reusing the old one.
 */
const RESULT_TTL_MS = 60_000;
const inflight = new Map<string, { promise: Promise<RefreshResult>; at: number }>();

export function refreshTokens(refreshToken: string, opts: RefreshOptions): Promise<RefreshResult> {
  const now = opts.now ?? Date.now;
  for (const [key, entry] of inflight) if (now() - entry.at > RESULT_TTL_MS) inflight.delete(key);
  const existing = inflight.get(refreshToken);
  if (existing) return existing.promise;
  const promise = doRefresh(refreshToken, opts).then((result) => {
    // Failures aren't worth remembering: the next request may succeed.
    if (result.kind === 'unavailable') inflight.delete(refreshToken);
    return result;
  });
  inflight.set(refreshToken, { promise, at: now() });
  return promise;
}

async function doRefresh(refreshToken: string, opts: RefreshOptions): Promise<RefreshResult> {
  const doFetch = opts.fetch ?? fetch;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.locale) headers['Accept-Language'] = opts.locale;
  if (opts.clientIp) headers['X-Forwarded-For'] = opts.clientIp;
  if (opts.userAgent) headers['User-Agent'] = opts.userAgent;
  try {
    const res = await doFetch(`${opts.apiUrl}/v1/auth/refresh`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ refreshToken, device: { platform: 'web', model: 'NutriX admin' } }),
      cache: 'no-store',
    });
    if (res.ok) return { kind: 'ok', tokens: (await res.json()) as TokenPair };
    if (res.status === 400 || res.status === 401) return { kind: 'invalid' };
    return { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** Test hook. */
export function resetRefreshCache() {
  inflight.clear();
}

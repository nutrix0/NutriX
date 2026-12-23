/**
 * Session cookies for the BFF. Both are httpOnly (never readable by page scripts), SameSite=Lax (not
 * sent on cross-site POSTs, so forms on other sites can't act as the user) and Secure in production.
 *
 * - `nx_at`: the short-lived access token; the cookie expires 30 s before the token does, so a present
 *   cookie always holds a usable token.
 * - `nx_rt`: the rotating refresh token; lives as long as the refresh token.
 */
export const ACCESS_COOKIE = 'nx_at';
export const REFRESH_COOKIE = 'nx_rt';

/** Seconds of safety margin before the access token's real expiry. */
export const ACCESS_SKEW_SEC = 30;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
}

export interface CookieSpec {
  name: string;
  value: string;
  options: {
    httpOnly: true;
    secure: boolean;
    sameSite: 'lax';
    path: '/';
    maxAge: number;
  };
}

const base = (secure: boolean, maxAge: number) =>
  ({ httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: Math.max(0, Math.floor(maxAge)) }) as const;

/** The two cookies that store `tokens`, with lifetimes derived from the token expiries. */
export function tokenCookies(tokens: TokenPair, opts: { secure: boolean; now?: number }): CookieSpec[] {
  const now = opts.now ?? Date.now();
  const accessSec = (Date.parse(tokens.accessTokenExpiresAt) - now) / 1000 - ACCESS_SKEW_SEC;
  const refreshSec = (Date.parse(tokens.refreshTokenExpiresAt) - now) / 1000;
  return [
    { name: ACCESS_COOKIE, value: tokens.accessToken, options: base(opts.secure, accessSec) },
    { name: REFRESH_COOKIE, value: tokens.refreshToken, options: base(opts.secure, refreshSec) },
  ];
}

/** Cookies that end the session in this browser. */
export function clearedCookies(secure: boolean): CookieSpec[] {
  return [ACCESS_COOKIE, REFRESH_COOKIE].map((name) => ({ name, value: '', options: base(secure, 0) }));
}

/** Only same-site relative paths are accepted as a post-login destination (no open redirects). */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}

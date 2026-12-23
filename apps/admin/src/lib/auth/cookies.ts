/**
 * Staff session cookies. They differ from the user site's on purpose:
 *
 * - their own names (`nxa_*`), so signing in to the website never yields an admin session and the
 *   other way round;
 * - `SameSite=Strict`: no cross-site request ever carries them, not even a top-level link;
 * - in production the `__Host-` prefix, which the browser only accepts with `Secure`, `Path=/` and no
 *   `Domain`, so a sibling subdomain can't set or overwrite them.
 *
 * All three are httpOnly: page scripts never see a token.
 */
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
}

export interface CookieSpec {
  name: string;
  value: string;
  options: { httpOnly: true; secure: boolean; sameSite: 'strict'; path: '/'; maxAge: number };
}

/** Seconds of margin before the access token's real expiry. */
export const ACCESS_SKEW_SEC = 30;
/** The sign-in challenge (mfaToken) lives 10 minutes on the API; the cookie a little less. */
export const MFA_COOKIE_MAX_AGE = 9 * 60;

export const cookieNames = (secure: boolean) => {
  const prefix = secure ? '__Host-' : '';
  return {
    access: `${prefix}nxa_at`,
    refresh: `${prefix}nxa_rt`,
    mfa: `${prefix}nxa_mfa`,
  };
};

const base = (secure: boolean, maxAge: number) =>
  ({ httpOnly: true, secure, sameSite: 'strict', path: '/', maxAge: Math.max(0, Math.floor(maxAge)) }) as const;

export function tokenCookies(tokens: TokenPair, opts: { secure: boolean; now?: number }): CookieSpec[] {
  const now = opts.now ?? Date.now();
  const names = cookieNames(opts.secure);
  const accessSec = (Date.parse(tokens.accessTokenExpiresAt) - now) / 1000 - ACCESS_SKEW_SEC;
  const refreshSec = (Date.parse(tokens.refreshTokenExpiresAt) - now) / 1000;
  return [
    { name: names.access, value: tokens.accessToken, options: base(opts.secure, accessSec) },
    { name: names.refresh, value: tokens.refreshToken, options: base(opts.secure, refreshSec) },
  ];
}

export const mfaCookie = (token: string, secure: boolean): CookieSpec => ({
  name: cookieNames(secure).mfa,
  value: token,
  options: base(secure, MFA_COOKIE_MAX_AGE),
});

/** Cookies that end every part of the staff session in this browser. */
export function clearedCookies(secure: boolean): CookieSpec[] {
  const n = cookieNames(secure);
  return [n.access, n.refresh, n.mfa].map((name) => ({ name, value: '', options: base(secure, 0) }));
}

/** Only same-site relative paths are accepted as a post-login destination (no open redirects). */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  if (next.startsWith('/login') || next.startsWith('/session-ended')) return fallback;
  return next;
}

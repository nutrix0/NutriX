import {
  ACCESS_COOKIE,
  ACCESS_SKEW_SEC,
  REFRESH_COOKIE,
  clearedCookies,
  safeNext,
  tokenCookies,
} from '@/lib/auth/cookies';

const now = Date.parse('2026-12-23T10:00:00.000Z');
const tokens = {
  accessToken: 'access-token-value',
  refreshToken: 'refresh-token-value',
  accessTokenExpiresAt: '2026-12-23T10:15:00.000Z',
  refreshTokenExpiresAt: '2027-01-22T10:00:00.000Z',
};

describe('session cookies', () => {
  it('stores both tokens in httpOnly, SameSite=Lax cookies on the whole site', () => {
    const [at, rt] = tokenCookies(tokens, { secure: true, now });
    expect(at!.name).toBe(ACCESS_COOKIE);
    expect(rt!.name).toBe(REFRESH_COOKIE);
    for (const c of [at!, rt!]) {
      expect(c.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/', secure: true });
    }
  });

  it('expires the access cookie before the token and the refresh cookie with its token', () => {
    const [at, rt] = tokenCookies(tokens, { secure: false, now });
    expect(at!.options.maxAge).toBe(15 * 60 - ACCESS_SKEW_SEC);
    expect(rt!.options.maxAge).toBe(30 * 24 * 3600);
    expect(at!.options.secure).toBe(false);
  });

  it('never produces a negative lifetime for an already-expired token', () => {
    const [at] = tokenCookies({ ...tokens, accessTokenExpiresAt: '2026-12-23T09:00:00.000Z' }, { secure: true, now });
    expect(at!.options.maxAge).toBe(0);
  });

  it('clears both cookies', () => {
    const cleared = clearedCookies(true);
    expect(cleared.map((c) => c.name)).toEqual([ACCESS_COOKIE, REFRESH_COOKIE]);
    expect(cleared.every((c) => c.value === '' && c.options.maxAge === 0)).toBe(true);
  });
});

describe('safeNext', () => {
  it('accepts same-site paths', () => {
    expect(safeNext('/app/progress?range=month', '/app')).toBe('/app/progress?range=month');
    expect(safeNext('/hi/app', '/app')).toBe('/hi/app');
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', 'app', '', null, undefined])(
    'rejects %s',
    (v) => {
      expect(safeNext(v, '/app')).toBe('/app');
    },
  );
});

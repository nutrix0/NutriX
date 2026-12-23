import { clearedCookies, cookieNames, mfaCookie, safeNext, tokenCookies } from '@/lib/auth/cookies';

const tokens = {
  accessToken: 'a',
  refreshToken: 'r',
  accessTokenExpiresAt: '2026-12-23T10:15:00.000Z',
  refreshTokenExpiresAt: '2026-12-23T18:00:00.000Z',
};
const now = Date.parse('2026-12-23T10:00:00.000Z');

describe('admin cookies', () => {
  it('uses its own names, with the __Host- prefix in production', () => {
    expect(cookieNames(false)).toEqual({ access: 'nxa_at', refresh: 'nxa_rt', mfa: 'nxa_mfa' });
    expect(cookieNames(true).access).toBe('__Host-nxa_at');
    // never the user site's names
    expect(Object.values(cookieNames(true))).not.toContain('nx_at');
  });

  it('is httpOnly, SameSite=Strict, path / and expires with the token (minus a skew)', () => {
    const [access, refresh] = tokenCookies(tokens, { secure: true, now });
    expect(access!.options).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 15 * 60 - 30,
    });
    expect(refresh!.options.maxAge).toBe(8 * 3600);
  });

  it('keeps the sign-in challenge under the API’s 10 minutes', () => {
    expect(mfaCookie('m', false).options.maxAge).toBeLessThan(600);
  });

  it('clears all three', () => {
    const c = clearedCookies(true);
    expect(c.map((x) => x.name)).toEqual(['__Host-nxa_at', '__Host-nxa_rt', '__Host-nxa_mfa']);
    expect(c.every((x) => x.options.maxAge === 0)).toBe(true);
  });

  it.each([
    ['/users/1', '/users/1'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    ['/login?next=/x', '/'],
    ['/session-ended', '/'],
    [undefined, '/'],
  ])('safeNext(%s) → %s', (input, out) => expect(safeNext(input)).toBe(out));
});

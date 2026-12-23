import { refreshTokens, resetRefreshCache } from '@/lib/auth/refresh';

const tokens = {
  accessToken: 'a',
  refreshToken: 'r2',
  accessTokenExpiresAt: '2026-12-23T10:15:00.000Z',
  refreshTokenExpiresAt: '2026-12-23T18:00:00.000Z',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => resetRefreshCache());

describe('refreshTokens (admin)', () => {
  it('identifies the dashboard as its own web device and returns the new pair', async () => {
    const fetch = vi.fn(async () => json(200, tokens));
    const r = await refreshTokens('r1', { apiUrl: 'http://api', fetch });
    expect(r).toEqual({ kind: 'ok', tokens });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api/v1/auth/refresh');
    expect(JSON.parse(String(init.body)).device).toMatchObject({ platform: 'web', model: 'NutriX admin' });
  });

  it('is single-flight: concurrent refreshes with one token make one request', async () => {
    const fetch = vi.fn(async () => json(200, tokens));
    const [a, b] = await Promise.all([
      refreshTokens('r1', { apiUrl: 'http://api', fetch }),
      refreshTokens('r1', { apiUrl: 'http://api', fetch }),
    ]);
    expect(a).toEqual(b);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reports an invalid refresh token (the session ended) separately from an outage', async () => {
    const invalid = await refreshTokens('bad', {
      apiUrl: 'http://api',
      fetch: vi.fn(async () => json(401, { code: 'INVALID_REFRESH_TOKEN' })),
    });
    expect(invalid.kind).toBe('invalid');
    resetRefreshCache();
    const down = await refreshTokens('r', { apiUrl: 'http://api', fetch: vi.fn(async () => json(503, {})) });
    expect(down.kind).not.toBe('ok');
    expect(down.kind).not.toBe('invalid');
  });
});

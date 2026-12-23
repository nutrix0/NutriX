import { refreshTokens, resetRefreshCache } from '@/lib/auth/refresh';

const tokens = {
  accessToken: 'a',
  refreshToken: 'r2',
  accessTokenExpiresAt: '2026-12-23T10:15:00.000Z',
  refreshTokenExpiresAt: '2027-01-22T10:00:00.000Z',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => resetRefreshCache());

describe('refreshTokens', () => {
  it('posts the refresh token with the browser details and returns new tokens', async () => {
    const fetch = vi.fn(async () => json(200, tokens));
    const result = await refreshTokens('r1', {
      apiUrl: 'http://api',
      fetch,
      clientIp: '203.0.113.9',
      userAgent: 'Firefox',
      locale: 'hi',
    });
    expect(result).toEqual({ kind: 'ok', tokens });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api/v1/auth/refresh');
    expect(JSON.parse(String(init.body))).toEqual({ refreshToken: 'r1', device: { platform: 'web' } });
    expect(init.headers).toMatchObject({
      'X-Forwarded-For': '203.0.113.9',
      'User-Agent': 'Firefox',
      'Accept-Language': 'hi',
    });
  });

  it('presents a rotating token only once, even to parallel callers', async () => {
    let resolve!: (r: Response) => void;
    const fetch = vi.fn(() => new Promise<Response>((r) => (resolve = r)));
    const a = refreshTokens('r1', { apiUrl: 'http://api', fetch });
    const b = refreshTokens('r1', { apiUrl: 'http://api', fetch });
    resolve(json(200, tokens));
    expect(await a).toEqual(await b);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('remembers the result for a minute, then forgets it', async () => {
    let t = 0;
    const fetch = vi.fn(async () => json(200, tokens));
    await refreshTokens('r1', { apiUrl: 'http://api', fetch, now: () => t });
    t = 59_000;
    await refreshTokens('r1', { apiUrl: 'http://api', fetch, now: () => t });
    expect(fetch).toHaveBeenCalledTimes(1);
    t = 61_000;
    await refreshTokens('r1', { apiUrl: 'http://api', fetch, now: () => t });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([400, 401])('treats %i as a finished session', async (status) => {
    const result = await refreshTokens('r1', { apiUrl: 'http://api', fetch: async () => json(status, {}) });
    expect(result).toEqual({ kind: 'invalid' });
  });

  it('reports outages without caching them', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValueOnce(new Error('ECONNREFUSED'))
      .mockResolvedValueOnce(json(503, {}))
      .mockResolvedValueOnce(json(200, tokens));
    expect(await refreshTokens('r1', { apiUrl: 'http://api', fetch })).toEqual({ kind: 'unavailable' });
    expect(await refreshTokens('r1', { apiUrl: 'http://api', fetch })).toEqual({ kind: 'unavailable' });
    expect((await refreshTokens('r1', { apiUrl: 'http://api', fetch })).kind).toBe('ok');
  });
});

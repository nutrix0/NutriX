import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApi, isRetryable, type TokenStore, type Tokens } from '../src/index';

function memoryTokens(initial: Partial<Tokens> = {}) {
  let access = initial.accessToken ?? null;
  let refresh = initial.refreshToken ?? null;
  const store: TokenStore & { cleared: number } = {
    cleared: 0,
    getAccessToken: () => access,
    getRefreshToken: async () => refresh,
    save: async (t) => {
      access = t.accessToken;
      refresh = t.refreshToken;
    },
    clear: async () => {
      access = null;
      refresh = null;
      store.cleared += 1;
    },
  };
  return store;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });

const problem = (status: number, code: string, extra: object = {}) =>
  json(status, { type: 't', title: 'x', status, code, ...extra });

describe('createApi', () => {
  it('sends the token and language, and returns typed data', async () => {
    const seen: Request[] = [];
    const api = createApi({
      baseUrl: 'https://api.test',
      tokens: memoryTokens({ accessToken: 'A1', refreshToken: 'R1' }),
      locale: () => 'hi',
      fetch: async (input) => {
        const req = input as Request;
        seen.push(req);
        return json(200, { status: 'ok' });
      },
    });
    const res = await api.GET('/healthz');
    expect(res.data).toEqual({ status: 'ok' });
    expect(seen[0]!.headers.get('Authorization')).toBe('Bearer A1');
    expect(seen[0]!.headers.get('Accept-Language')).toBe('hi');
  });

  it('refreshes an expired access token once and retries the request', async () => {
    const tokens = memoryTokens({ accessToken: 'OLD', refreshToken: 'R1-xxxxxxxxxxxxxxxxxxxx' });
    const calls: string[] = [];
    const api = createApi({
      baseUrl: 'https://api.test',
      tokens,
      locale: () => 'en',
      fetch: async (input, init) => {
        const req = input instanceof Request ? input : new Request(String(input), init);
        calls.push(`${req.method} ${new URL(req.url).pathname} ${req.headers.get('Authorization') ?? ''}`);
        if (req.url.endsWith('/v1/auth/refresh')) {
          return json(200, {
            accessToken: 'NEW',
            refreshToken: 'R2-xxxxxxxxxxxxxxxxxxxx',
            accessTokenExpiresAt: 'x',
            refreshTokenExpiresAt: 'y',
          });
        }
        if (req.headers.get('Authorization') === 'Bearer OLD') return problem(401, 'TOKEN_EXPIRED');
        return json(200, { id: 'me' });
      },
    });
    const res = await api.GET('/v1/me');
    expect(res.data).toEqual({ id: 'me' });
    expect(calls).toEqual(['GET /v1/me Bearer OLD', 'POST /v1/auth/refresh ', 'GET /v1/me Bearer NEW']);
    expect(await tokens.getRefreshToken()).toBe('R2-xxxxxxxxxxxxxxxxxxxx');
  });

  it('signs out when the refresh token is rejected', async () => {
    const tokens = memoryTokens({ accessToken: 'OLD', refreshToken: 'R1-xxxxxxxxxxxxxxxxxxxx' });
    const onSignedOut = vi.fn();
    const api = createApi({
      baseUrl: 'https://api.test',
      tokens,
      locale: () => 'en',
      onSignedOut,
      fetch: async (input, init) => {
        const req = input instanceof Request ? input : new Request(String(input), init);
        if (req.url.endsWith('/v1/auth/refresh')) return problem(401, 'INVALID_REFRESH_TOKEN');
        return problem(401, 'TOKEN_EXPIRED');
      },
    });
    await expect(api.GET('/v1/me')).rejects.toMatchObject({ status: 401, code: 'TOKEN_EXPIRED' });
    expect(onSignedOut).toHaveBeenCalledOnce();
    expect(tokens.cleared).toBe(1);
  });

  it('uses a custom refresh exchange when given one', async () => {
    const tokens = memoryTokens({ accessToken: 'OLD', refreshToken: 'R1-xxxxxxxxxxxxxxxxxxxx' });
    const exchange = vi.fn(async () => ({
      accessToken: 'NEW',
      refreshToken: 'R2-xxxxxxxxxxxxxxxxxxxx',
      accessTokenExpiresAt: 'x',
      refreshTokenExpiresAt: 'y',
    }));
    const api = createApi({
      baseUrl: 'https://api.test',
      tokens,
      locale: () => 'en',
      exchangeRefreshToken: exchange,
      fetch: async (input, init) => {
        const req = input instanceof Request ? input : new Request(String(input), init);
        if (req.url.endsWith('/v1/auth/refresh')) throw new Error('built-in refresh must not run');
        if (req.headers.get('Authorization') === 'Bearer OLD') return problem(401, 'TOKEN_EXPIRED');
        return json(200, { id: 'me' });
      },
    });
    expect((await api.GET('/v1/me')).data).toEqual({ id: 'me' });
    expect(exchange).toHaveBeenCalledWith('R1-xxxxxxxxxxxxxxxxxxxx');
    expect(tokens.getAccessToken()).toBe('NEW');
  });

  it('clears the session when a custom refresh exchange says it is invalid', async () => {
    const tokens = memoryTokens({ accessToken: 'OLD', refreshToken: 'R1-xxxxxxxxxxxxxxxxxxxx' });
    const onSignedOut = vi.fn();
    const api = createApi({
      baseUrl: 'https://api.test',
      tokens,
      locale: () => 'en',
      onSignedOut,
      exchangeRefreshToken: async () => 'invalid',
      fetch: async () => problem(401, 'TOKEN_EXPIRED'),
    });
    await expect(api.GET('/v1/me')).rejects.toMatchObject({ status: 401 });
    expect(tokens.cleared).toBe(1);
    expect(onSignedOut).toHaveBeenCalledOnce();
  });

  it('throws ApiError with field errors, and marks network failures retryable', async () => {
    const api = createApi({
      baseUrl: 'https://api.test',
      tokens: memoryTokens(),
      locale: () => 'en',
      fetch: async () =>
        problem(400, 'VALIDATION_FAILED', { errors: [{ path: 'body.email', message: 'invalid email' }] }),
    });
    const err = await api.POST('/v1/auth/login', { body: { email: 'x', password: 'y' } }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).fieldErrors()).toEqual({ email: 'invalid email' });
    expect(isRetryable(err)).toBe(false);

    const offline = createApi({
      baseUrl: 'https://api.test',
      tokens: memoryTokens(),
      locale: () => 'en',
      fetch: async () => {
        throw new TypeError('Network request failed');
      },
    });
    const netErr = await offline.GET('/healthz').catch((e: unknown) => e);
    expect(netErr).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    expect(isRetryable(netErr)).toBe(true);
  });
});

import createClient, { type Client, type Middleware } from 'openapi-fetch';
import type { components, paths } from './schema';

export type { components, paths } from './schema';
export type Schemas = components['schemas'];
export type Problem = Schemas['Problem'];
export type ErrorCode = Problem['code'];
export type Locale = 'en' | 'hi';

/** An API failure with the server's RFC 9457 problem details (or a network failure). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | 'NETWORK_ERROR';
  readonly problem: Problem | null;

  constructor(status: number, problem: Problem | null, message?: string) {
    super(message ?? problem?.detail ?? problem?.title ?? `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = problem?.code ?? 'NETWORK_ERROR';
    this.problem = problem;
  }

  /** Field errors keyed by path without the location prefix (`body.`, `query.`). */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const e of this.problem?.errors ?? []) {
      const key = e.path.replace(/^(body|query|params)\./, '');
      out[key] ??= e.message;
    }
    return out;
  }
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
}

/** Where the client keeps tokens. Mobile: SecureStore; web: memory + storage. */
export interface TokenStore {
  getAccessToken(): string | null;
  getRefreshToken(): Promise<string | null>;
  save(tokens: Tokens): Promise<void>;
  clear(): Promise<void>;
}

export interface ApiOptions {
  baseUrl: string;
  tokens: TokenStore;
  locale: () => Locale;
  /** Called when the session can't be refreshed (signed out elsewhere, expired). */
  onSignedOut?: () => void;
  fetch?: typeof fetch;
  /** Sent on refresh so the session list shows the device. */
  device?: { platform?: 'android' | 'ios' | 'web'; model?: string; appVersion?: string };
  /**
   * Replaces the built-in refresh call (e.g. a server that shares one refresh across concurrent
   * requests). Returns the new tokens, `'invalid'` when the session is over, or `'unavailable'`.
   */
  exchangeRefreshToken?: (refreshToken: string) => Promise<Tokens | 'invalid' | 'unavailable'>;
}

export type NutrixClient = Client<paths> & {
  /** Exchanges the refresh token for new tokens (single-flight). Returns false if signed out. */
  refresh(): Promise<boolean>;
};

const REFRESHABLE: readonly string[] = ['TOKEN_EXPIRED', 'INVALID_TOKEN'];

async function readProblem(res: Response): Promise<Problem | null> {
  try {
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('json')) return null;
    return (await res.clone().json()) as Problem;
  } catch {
    return null;
  }
}

/** Creates the typed client. Every response with status ≥ 400 throws an {@link ApiError}. */
export function createApi(opts: ApiOptions): NutrixClient {
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const pending = new Map<string, Request>();
  let refreshing: Promise<boolean> | null = null;

  async function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      const refreshToken = await opts.tokens.getRefreshToken();
      if (!refreshToken) return false;
      if (opts.exchangeRefreshToken) {
        const result = await opts.exchangeRefreshToken(refreshToken);
        if (result === 'unavailable') return false;
        if (result === 'invalid') {
          await opts.tokens.clear();
          opts.onSignedOut?.();
          return false;
        }
        await opts.tokens.save(result);
        return true;
      }
      try {
        const res = await doFetch(`${opts.baseUrl}/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept-Language': opts.locale() },
          body: JSON.stringify({ refreshToken, ...(opts.device ? { device: opts.device } : {}) }),
        });
        if (res.ok) {
          await opts.tokens.save((await res.json()) as Tokens);
          return true;
        }
        if (res.status === 401 || res.status === 400) {
          await opts.tokens.clear();
          opts.onSignedOut?.();
        }
        return false;
      } catch {
        // Offline: keep the tokens and try again later.
        return false;
      }
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  const auth: Middleware = {
    onRequest({ request, id }) {
      const token = opts.tokens.getAccessToken();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
      request.headers.set('Accept-Language', opts.locale());
      pending.set(id, request.clone());
      return request;
    },
    async onResponse({ response, id }) {
      const original = pending.get(id);
      pending.delete(id);
      if (response.status !== 401 || !original) return response;
      const problem = await readProblem(response);
      if (!problem || !REFRESHABLE.includes(problem.code) || !(await refresh())) return response;
      const retry = new Request(original, { headers: new Headers(original.headers) });
      retry.headers.set('Authorization', `Bearer ${opts.tokens.getAccessToken() ?? ''}`);
      return doFetch(retry);
    },
    async onError({ id }) {
      pending.delete(id);
      return new Response(
        JSON.stringify({ type: 'about:blank', title: 'Network error', status: 0, code: 'NETWORK_ERROR' }),
        { status: 599, headers: { 'Content-Type': 'application/json', 'X-Nutrix-Network-Error': '1' } },
      );
    },
  };

  const throwOnError: Middleware = {
    async onResponse({ response }) {
      if (response.ok) return response;
      if (response.headers.get('X-Nutrix-Network-Error')) throw new ApiError(0, null, 'Network error');
      throw new ApiError(response.status, await readProblem(response));
    },
  };

  const client = createClient<paths>({ baseUrl: opts.baseUrl, fetch: doFetch });
  // Middleware runs in order on requests and in reverse on responses: auth retries first.
  client.use(throwOnError, auth);
  return Object.assign(client, { refresh });
}

/** True for failures that mean "try again later" (offline, server busy). */
export const isRetryable = (err: unknown): boolean =>
  err instanceof ApiError && (err.status === 0 || err.status === 429 || err.status >= 500);

/** Unwraps an openapi-fetch result: errors are already thrown by the middleware. */
export function data<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.data === undefined) {
    if (result.response.status === 204) return undefined as T;
    throw new ApiError(result.response.status, null, 'Empty response');
  }
  return result.data;
}

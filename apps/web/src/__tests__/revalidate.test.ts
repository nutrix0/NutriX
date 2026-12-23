import { createHmac } from 'node:crypto';
import { checkSignature, MAX_PATHS, parsePayload, routesToRevalidate } from '@/lib/revalidate';

const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath: (p: string) => revalidatePath(p) }));

/** Test-only value (not a real secret). */
const SECRET = 'x'.repeat(32);
/** Signs exactly like the API's HttpWebRevalidator. */
const sign = (body: string, ts: string, secret = SECRET) =>
  `sha256=${createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex')}`;

describe('webhook signature', () => {
  const body = JSON.stringify({ type: 'foods', keys: ['dal'], paths: ['/foods/dal'], version: 3 });
  const now = 1_798_000_000;
  const ts = String(now);

  it('accepts the API’s signature', () => {
    expect(checkSignature({ secret: SECRET, body, timestamp: ts, signature: sign(body, ts), nowSeconds: now })).toBe(
      'ok',
    );
  });

  it('rejects a wrong secret, a changed body, junk and missing headers', () => {
    expect(
      checkSignature({ secret: SECRET, body, timestamp: ts, signature: sign(body, ts, 'other'), nowSeconds: now }),
    ).toBe('invalid');
    expect(
      checkSignature({ secret: SECRET, body: `${body} `, timestamp: ts, signature: sign(body, ts), nowSeconds: now }),
    ).toBe('invalid');
    expect(checkSignature({ secret: SECRET, body, timestamp: ts, signature: 'sha256=abc', nowSeconds: now })).toBe(
      'invalid',
    );
    expect(checkSignature({ secret: SECRET, body, timestamp: null, signature: sign(body, ts), nowSeconds: now })).toBe(
      'missing',
    );
    expect(
      checkSignature({ secret: SECRET, body, timestamp: 'x1', signature: sign(body, 'x1'), nowSeconds: now }),
    ).toBe('invalid');
  });

  it('rejects replays older than five minutes', () => {
    const old = String(now - 301);
    expect(checkSignature({ secret: SECRET, body, timestamp: old, signature: sign(body, old), nowSeconds: now })).toBe(
      'stale',
    );
  });
});

describe('paths to revalidate', () => {
  it('maps public English paths to the /en tree and keeps Hindi and the sitemap', () => {
    expect(
      routesToRevalidate(['/foods/dal', '/hi/foods/dal', '/foods', '/hi/foods', '/sitemap.xml', '/recipes/poha']),
    ).toEqual(['/en/foods/dal', '/hi/foods/dal', '/en/foods', '/hi/foods', '/sitemap.xml', '/en/recipes/poha']);
  });

  it('drops anything that isn’t a content page', () => {
    expect(
      routesToRevalidate(['/app', '/app/billing', '/', '/foods/../app', '/foods/Dal', 'foods/x', 42, null]),
    ).toEqual([]);
  });

  it('caps the number of paths', () => {
    const many = Array.from({ length: MAX_PATHS + 10 }, (_, i) => `/foods/item-${i}`);
    expect(routesToRevalidate(many)).toHaveLength(MAX_PATHS);
  });

  it('parses only the API’s payload shape', () => {
    expect(parsePayload('{"type":"foods","keys":["a"],"paths":["/foods/a"],"version":2}')).toEqual({
      type: 'foods',
      keys: ['a'],
      paths: ['/foods/a'],
      version: 2,
    });
    expect(parsePayload('not json')).toBeNull();
    expect(parsePayload('{"type":"foods"}')).toBeNull();
  });
});

describe('POST /api/revalidate', () => {
  const now = () => String(Math.floor(Date.now() / 1000));
  const call = async (body: string, headers: Record<string, string>) => {
    const { POST } = await import('@/app/api/revalidate/route');
    const { NextRequest } = await import('next/server');
    return POST(new NextRequest('http://localhost/api/revalidate', { method: 'POST', body, headers }));
  };

  beforeEach(() => {
    revalidatePath.mockClear();
    process.env.WEB_REVALIDATE_SECRET = SECRET;
  });
  afterAll(() => {
    delete process.env.WEB_REVALIDATE_SECRET;
  });

  it('revalidates the pages of a signed publish', async () => {
    const body = JSON.stringify({
      type: 'exercises',
      keys: ['arnold-press'],
      paths: ['/exercises/arnold-press', '/hi/exercises/arnold-press', '/sitemap.xml'],
      version: 7,
    });
    const ts = now();
    const res = await call(body, { 'x-nutrix-timestamp': ts, 'x-nutrix-signature': sign(body, ts) });
    expect(res.status).toBe(200);
    expect(revalidatePath.mock.calls.map((c) => c[0])).toEqual([
      '/en/exercises/arnold-press',
      '/hi/exercises/arnold-press',
      '/sitemap.xml',
    ]);
  });

  it('refuses unsigned requests and does nothing', async () => {
    const body = JSON.stringify({ type: 'foods', keys: [], paths: ['/foods/dal'], version: 1 });
    const res = await call(body, { 'x-nutrix-timestamp': now(), 'x-nutrix-signature': 'sha256=' + '0'.repeat(64) });
    expect(res.status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('is off until a secret is configured', async () => {
    delete process.env.WEB_REVALIDATE_SECRET;
    const res = await call('{}', {});
    expect(res.status).toBe(503);
  });
});

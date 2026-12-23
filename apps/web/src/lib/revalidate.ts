import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * On-demand revalidation for CMS publishes. The API (src/modules/cms/revalidate.ts) POSTs
 * `{type, keys, paths, version}` signed with HMAC-SHA256 over `${timestamp}.${body}`:
 * headers `X-NutriX-Timestamp` (unix seconds) and `X-NutriX-Signature: sha256=<hex>`.
 */
export const MAX_SKEW_SECONDS = 300;
export const MAX_BODY_BYTES = 16 * 1024;
export const MAX_PATHS = 50;

export type SignatureCheck = 'ok' | 'missing' | 'stale' | 'invalid';

export function checkSignature(opts: {
  secret: string;
  body: string;
  timestamp: string | null;
  signature: string | null;
  nowSeconds?: number;
}): SignatureCheck {
  const { secret, body, timestamp, signature } = opts;
  if (!timestamp || !signature) return 'missing';
  if (!/^\d{1,12}$/.test(timestamp)) return 'invalid';
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(timestamp)) > MAX_SKEW_SECONDS) return 'stale';
  const m = /^sha256=([0-9a-f]{64})$/i.exec(signature.trim());
  if (!m) return 'invalid';
  const expected = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest();
  const given = Buffer.from(m[1]!, 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected) ? 'ok' : 'invalid';
}

/** Public paths the CMS may ask about: content pages (English and Hindi), their indexes, and the sitemap. */
const ALLOWED = /^\/(?:hi\/)?(?:exercises|foods|recipes)(?:\/[a-z0-9][a-z0-9-]{0,119})?$/;

/**
 * Maps the public paths in a webhook to the routes Next caches. English pages are served from the
 * `/en` tree (the proxy rewrites unprefixed URLs), so `/foods/dal` is cached as `/en/foods/dal`.
 * Unknown or malformed paths are dropped, never revalidated.
 */
export function routesToRevalidate(paths: readonly unknown[]): string[] {
  const out = new Set<string>();
  for (const p of paths.slice(0, MAX_PATHS)) {
    if (typeof p !== 'string') continue;
    if (p === '/sitemap.xml') {
      out.add('/sitemap.xml');
      continue;
    }
    if (!ALLOWED.test(p)) continue;
    out.add(p.startsWith('/hi/') ? p : `/en${p}`);
  }
  return [...out];
}

/** The webhook body, or null if it isn't the shape the API sends. */
export function parsePayload(body: string): { type: string; keys: string[]; paths: unknown[]; version: number } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.type !== 'string' || !Array.isArray(r.paths) || !Array.isArray(r.keys)) return null;
  return {
    type: r.type,
    keys: r.keys.filter((k): k is string => typeof k === 'string'),
    paths: r.paths,
    version: typeof r.version === 'number' ? r.version : 0,
  };
}

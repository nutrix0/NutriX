import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { checkSignature, MAX_BODY_BYTES, parsePayload, routesToRevalidate } from '@/lib/revalidate';

export const dynamic = 'force-dynamic';

const problem = (status: number, title: string) =>
  NextResponse.json({ title, status }, { status, headers: { 'Content-Type': 'application/problem+json' } });

/** CMS publish webhook: regenerates the changed exercise, food and recipe pages and the sitemap. */
export async function POST(req: NextRequest) {
  const secret = process.env.WEB_REVALIDATE_SECRET ?? '';
  if (!secret) return problem(503, 'Revalidation is not configured');
  const length = Number(req.headers.get('content-length') ?? '0');
  if (length > MAX_BODY_BYTES) return problem(413, 'Payload too large');
  const body = await req.text();
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) return problem(413, 'Payload too large');

  const check = checkSignature({
    secret,
    body,
    timestamp: req.headers.get('x-nutrix-timestamp'),
    signature: req.headers.get('x-nutrix-signature'),
  });
  if (check !== 'ok') return problem(401, 'Invalid signature');

  const payload = parsePayload(body);
  if (!payload) return problem(400, 'Invalid payload');
  const routes = routesToRevalidate(payload.paths);
  for (const route of routes) revalidatePath(route);
  return NextResponse.json({ revalidated: routes, version: payload.version });
}

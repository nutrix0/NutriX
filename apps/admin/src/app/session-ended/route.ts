import { NextResponse, type NextRequest } from 'next/server';
import { clearedCookies, safeNext } from '@/lib/auth/cookies';
import { env } from '@/lib/env';

/** Pages can't clear cookies, so they send an ended session here; this clears them and goes to sign-in. */
export function GET(req: NextRequest) {
  const reason = req.nextUrl.searchParams.get('reason') ?? 'signed_out';
  const next = safeNext(req.nextUrl.searchParams.get('next'));
  const url = new URL('/login', req.nextUrl.origin);
  url.searchParams.set('reason', ['expired', 'mfa', 'signed_out'].includes(reason) ? reason : 'signed_out');
  url.searchParams.set('next', next);
  const res = NextResponse.redirect(url);
  for (const c of clearedCookies(env.isProd)) res.cookies.set(c.name, c.value, c.options);
  return res;
}

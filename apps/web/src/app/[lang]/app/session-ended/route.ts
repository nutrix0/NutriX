import { NextResponse, type NextRequest } from 'next/server';
import { clearedCookies, safeNext } from '@/lib/auth/cookies';
import { env } from '@/lib/env';
import { isLocale, localePath } from '@/lib/locale';

/** The API rejected this session: forget it in the browser and ask the person to sign in again. */
export async function GET(req: NextRequest, { params }: RouteContext<'/[lang]/app/session-ended'>) {
  const { lang } = await params;
  const locale = isLocale(lang) ? lang : 'en';
  const next = safeNext(req.nextUrl.searchParams.get('next'), localePath(locale, '/app'));
  const url = new URL(`${localePath(locale, '/login')}?ended=1&next=${encodeURIComponent(next)}`, req.url);
  const res = NextResponse.redirect(url);
  for (const c of clearedCookies(env.isProd)) res.cookies.set(c.name, c.value, c.options);
  return res;
}

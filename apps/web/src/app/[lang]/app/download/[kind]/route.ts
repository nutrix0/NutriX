import { ApiError } from '@nutrix/api';
import { NextResponse, type NextRequest } from 'next/server';
import { sessionApi } from '@/lib/auth/session';
import { addDays, isLocalDate, todayIn } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';

/** Files the dashboard can download. Each streams straight from the API; nothing is stored here. */
const KINDS = ['progress-csv', 'report-week', 'report-month', 'my-data', 'receipt'] as const;
type Kind = (typeof KINDS)[number];

const PASS_HEADERS = ['content-type', 'content-disposition', 'content-length'];

export async function GET(req: NextRequest, { params }: RouteContext<'/[lang]/app/download/[kind]'>) {
  const { lang, kind } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  if (!(KINDS as readonly string[]).includes(kind)) return new NextResponse('Not found', { status: 404 });
  const api = await sessionApi(locale);
  const dateParam = req.nextUrl.searchParams.get('date');
  const id = req.nextUrl.searchParams.get('id') ?? '';
  if (kind === 'receipt' && !/^[0-9a-f]{24}$/.test(id)) return new NextResponse('Not found', { status: 404 });
  try {
    const me = (await api.GET('/v1/me')).data;
    const today = todayIn(me?.timezone ?? 'Asia/Kolkata');
    const date = isLocalDate(dateParam) && dateParam <= today ? dateParam : today;
    const res = await fetchFile(api, kind as Kind, date, id);
    if (!res.ok || !res.body) return failure(req, locale, res.status);
    const headers = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    for (const h of PASS_HEADERS) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    if (!headers.has('content-disposition'))
      headers.set('content-disposition', `attachment; filename="nutrix-${kind}-${date}"`);
    return new NextResponse(res.body, { status: 200, headers });
  } catch (err) {
    return failure(req, locale, err instanceof ApiError ? err.status : 502);
  }
}

async function fetchFile(
  api: Awaited<ReturnType<typeof sessionApi>>,
  kind: Kind,
  date: string,
  id: string,
): Promise<Response> {
  switch (kind) {
    case 'progress-csv':
      return (
        await api.GET('/v1/progress/export.csv', {
          params: { query: { from: addDays(date, -89), to: date } },
          parseAs: 'stream',
        })
      ).response;
    case 'report-week':
      return (
        await api.GET('/v1/progress/report.pdf', { params: { query: { range: 'week', date } }, parseAs: 'stream' })
      ).response;
    case 'report-month':
      return (
        await api.GET('/v1/progress/report.pdf', { params: { query: { range: 'month', date } }, parseAs: 'stream' })
      ).response;
    case 'my-data':
      return (await api.GET('/v1/privacy/export', { parseAs: 'stream' })).response;
    case 'receipt':
      return (await api.GET('/v1/billing/payments/{id}/receipt.pdf', { params: { path: { id } }, parseAs: 'stream' }))
        .response;
  }
}

/** Sends the person back to the page they came from with an error flag, or to sign in. */
function failure(req: NextRequest, locale: Locale, status: number) {
  if (status === 401) return NextResponse.redirect(new URL(localePath(locale, '/app/session-ended'), req.url));
  const back = new URL(req.headers.get('referer') ?? localePath(locale, '/app/reports'), req.url);
  if (back.origin !== req.nextUrl.origin) back.href = new URL(localePath(locale, '/app/reports'), req.url).href;
  back.searchParams.set('download', status === 429 ? 'busy' : 'failed');
  return NextResponse.redirect(back, 303);
}

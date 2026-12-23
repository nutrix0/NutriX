'use server';

import { ApiError, data } from '@nutrix/api';
import { refresh } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';
import { getDict } from '@/i18n';
import { apiFieldErrors, appErrorMessage } from '@/lib/api-errors';
import { sessionApi } from '@/lib/auth/session';
import { str, type FormState } from '@/lib/form-state';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { parseRating, SUPPORT_LIMITS, validateReply, validateTicket, type TicketCategory } from '@/lib/support';

const loc = (value: string): Locale => (isLocale(value) ? value : 'en');

/** What the form shows when the API refuses: rate limits and closed tickets get their own words. */
function failure(err: unknown, locale: Locale, values: Record<string, string>): FormState {
  unstable_rethrow(err);
  const d = getDict(locale);
  if (err instanceof ApiError && err.status === 401) redirect(localePath(locale, '/app/session-ended'));
  let message = appErrorMessage(err, d);
  if (err instanceof ApiError && err.status === 429) message = d.app.help.errors.rateLimited;
  if (err instanceof ApiError && err.status === 409) message = d.app.help.errors.closed;
  return { status: 'error', message, fields: apiFieldErrors(err), values };
}

export async function createTicket(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const e = getDict(locale).app.help.errors;
  const input = { subject: str(form, 'subject'), category: str(form, 'category'), message: str(form, 'message') };
  const problems = validateTicket(input);
  if (Object.keys(problems).length) {
    const fields = Object.fromEntries(Object.entries(problems).map(([k, v]) => [k, e[v]]));
    return { status: 'error', fields, values: input };
  }
  let target: string;
  try {
    const api = await sessionApi(locale);
    const ticket = data(
      await api.POST('/v1/support/tickets', {
        body: {
          subject: input.subject.trim(),
          // validateTicket checked it is one of the categories.
          category: input.category as TicketCategory,
          message: input.message.trim(),
        },
      }),
    );
    target = localePath(locale, `/app/help/${ticket.id}?sent=${ticket.number}`);
  } catch (err) {
    return failure(err, locale, input);
  }
  redirect(target);
}

export async function replyToTicket(
  localeArg: string,
  ticketId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const message = str(form, 'message');
  const problem = validateReply(message);
  if (problem) return { status: 'error', fields: { message: d.app.help.errors[problem] }, values: { message } };
  try {
    const api = await sessionApi(locale);
    data(
      await api.POST('/v1/support/tickets/{id}/messages', {
        params: { path: { id: ticketId } },
        body: { message: message.trim() },
      }),
    );
  } catch (err) {
    return failure(err, locale, { message });
  }
  refresh();
  return { status: 'success', message: d.app.help.replySent };
}

export async function sendFeedback(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const rating = parseRating(str(form, 'rating'));
  const message = str(form, 'message').trim();
  const fields: Record<string, string> = {};
  if (!rating) fields.rating = d.app.help.errors.ratingRequired;
  if (message.length > SUPPORT_LIMITS.feedbackMax) fields.message = d.app.help.errors.feedbackLong;
  if (Object.keys(fields).length || !rating) return { status: 'error', fields, values: { message } };
  try {
    const api = await sessionApi(locale);
    data(
      await api.POST('/v1/feedback', {
        body: { rating, ...(message ? { message } : {}), screen: 'web/help', platform: 'web' },
      }),
    );
  } catch (err) {
    return failure(err, locale, { message });
  }
  return { status: 'success', message: d.app.help.thanks };
}

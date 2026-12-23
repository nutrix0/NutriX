'use server';

import { ApiError, data } from '@nutrix/api';
import { refresh } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';
import { getDict } from '@/i18n';
import { apiFieldErrors, appErrorMessage } from '@/lib/api-errors';
import { anonymousApi, clearSession, sessionApi } from '@/lib/auth/session';
import { str, type FormState } from '@/lib/form-state';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { normalizeEmail, validateCode, validateEmail } from '@/lib/validation';

const loc = (value: string): Locale => (isLocale(value) ? value : 'en');

function failed(locale: Locale, err: unknown): FormState {
  unstable_rethrow(err);
  if (err instanceof ApiError && err.status === 401 && err.code !== 'INVALID_CREDENTIALS') {
    redirect(localePath(locale, '/app/session-ended'));
  }
  const d = getDict(locale);
  if (err instanceof ApiError && err.code === 'INVALID_CODE')
    return { status: 'error', message: d.auth.errors.codeWrong };
  if (err instanceof ApiError && (err.code === 'TOO_MANY_ATTEMPTS' || err.code === 'RATE_LIMITED')) {
    return { status: 'error', message: d.auth.errors.rateLimited };
  }
  return { status: 'error', message: appErrorMessage(err, d), fields: apiFieldErrors(err) };
}

/** Grants or withdraws one consent, recording the notice version the person was shown. */
export async function setConsent(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const purpose = str(form, 'purpose');
  const granted = str(form, 'granted') === 'true';
  const noticeVersion = str(form, 'noticeVersion');
  try {
    const api = await sessionApi(locale);
    await api.PUT('/v1/privacy/consents/{purpose}', {
      params: { path: { purpose: purpose as 'analytics' } },
      body: { granted, noticeVersion, channel: 'web' },
    });
  } catch (err) {
    return failed(locale, err);
  }
  refresh();
  return { status: 'success', message: getDict(locale).app.privacy.updated };
}

export async function sendDeletionCode(localeArg: string, _prev: FormState, _form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  try {
    const api = await sessionApi(locale);
    await api.POST('/v1/privacy/deletion/code');
  } catch (err) {
    return failed(locale, err);
  }
  return { status: 'success', message: getDict(locale).app.privacy.codeSent };
}

/**
 * Schedules account deletion after re-authentication. The API signs the account out everywhere,
 * so the browser session is cleared and the person lands on a confirmation page.
 */
export async function requestDeletion(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const method = str(form, 'method');
  const password = str(form, 'password');
  const code = str(form, 'code').trim();
  if (str(form, 'confirm') !== 'on') return { status: 'error', fields: { confirm: d.app.privacy.confirmRequired } };
  if (method === 'code' && validateCode(code)) return { status: 'error', fields: { code: d.auth.errors.codeInvalid } };
  if (method !== 'code' && !password) return { status: 'error', fields: { password: d.auth.errors.passwordRequired } };
  let scheduledFor: string;
  try {
    const api = await sessionApi(locale);
    const res = data(await api.POST('/v1/privacy/deletion', { body: method === 'code' ? { code } : { password } }));
    scheduledFor = res.status === 'scheduled' ? res.scheduledFor : '';
  } catch (err) {
    if (err instanceof ApiError && err.code === 'INVALID_CREDENTIALS') {
      return { status: 'error', fields: { password: d.app.errors.wrongPassword } };
    }
    return failed(locale, err);
  }
  await clearSession();
  redirect(`${localePath(locale, '/delete-account')}?scheduled=${encodeURIComponent(scheduledFor)}`);
}

export async function cancelDeletion(localeArg: string, _prev: FormState, _form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  try {
    const api = await sessionApi(locale);
    await api.DELETE('/v1/privacy/deletion');
  } catch (err) {
    // 409: erasure has already started and can no longer be stopped.
    if (err instanceof ApiError && err.status === 409) return { status: 'error', message: d.app.privacy.cancelTooLate };
    return failed(locale, err);
  }
  refresh();
  return { status: 'success', message: d.app.privacy.cancelled };
}

/** Public page: emails a link that schedules deletion, for people who can't sign in. */
export async function requestPublicDeletion(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const email = normalizeEmail(str(form, 'email'));
  const bad = validateEmail(email);
  if (bad) return { status: 'error', fields: { email: d.auth.errors[bad] }, values: { email } };
  try {
    const api = await anonymousApi(locale);
    await api.POST('/v1/public/deletion-requests', { body: { email } });
  } catch (err) {
    return { ...failed(locale, err), values: { email } };
  }
  // The same answer whether or not an account exists, so the form can't reveal who has one.
  return { status: 'success', message: d.deletion.sent };
}

/** Confirms a public deletion request from the emailed link (a button press, never on page load). */
export async function confirmPublicDeletion(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const d = getDict(locale);
  const token = str(form, 'token');
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) return { status: 'error', message: d.deletion.confirmInvalid };
  try {
    const api = await anonymousApi(locale);
    const res = data(await api.POST('/v1/public/deletion-requests/confirm', { body: { token } }));
    if (res.status !== 'scheduled') return { status: 'error', message: d.deletion.confirmInvalid };
    return { status: 'success', message: d.deletion.confirmed, values: { scheduledFor: res.scheduledFor } };
  } catch (err) {
    if (err instanceof ApiError && (err.code === 'INVALID_LINK' || err.status === 400)) {
      return { status: 'error', message: d.deletion.confirmInvalid };
    }
    return failed(locale, err);
  }
}

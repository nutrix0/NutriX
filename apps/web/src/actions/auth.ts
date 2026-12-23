'use server';

import { ApiError } from '@nutrix/api';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDict } from '@/i18n';
import { apiFieldErrors, authErrorMessage } from '@/lib/api-errors';
import { REFRESH_COOKIE, safeNext } from '@/lib/auth/cookies';
import { anonymousApi, clearSession, saveSession, sessionApi } from '@/lib/auth/session';
import { str, type FormState } from '@/lib/form-state';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import {
  normalizeEmail,
  parseDob,
  validateCode,
  validateDob,
  validateEmail,
  validateNewPassword,
  type FieldError,
} from '@/lib/validation';

const loc = (value: string): Locale => (isLocale(value) ? value : 'en');

function fieldMessages(locale: Locale, errors: Record<string, FieldError | null>): Record<string, string> | null {
  const d = getDict(locale);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(errors)) if (v) out[k] = d.auth.errors[v];
  return Object.keys(out).length ? out : null;
}

function failure(locale: Locale, err: unknown, values: Record<string, string>): FormState {
  if (err instanceof Error && 'digest' in err) throw err; // let redirect() through
  return { status: 'error', message: authErrorMessage(err, getDict(locale)), fields: apiFieldErrors(err), values };
}

/** After signing in, go where the person was headed, in their account language. */
function destination(userLocale: string | undefined, next: string): string {
  const locale = loc(userLocale ?? 'en');
  return safeNext(next, localePath(locale, '/app'));
}

export async function login(localeArg: string, next: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const email = normalizeEmail(str(form, 'email'));
  const password = str(form, 'password');
  const fields = fieldMessages(locale, {
    email: validateEmail(email),
    password: password ? null : 'passwordRequired',
  });
  if (fields) return { status: 'error', fields, values: { email } };
  let target: string;
  try {
    const api = await anonymousApi(locale);
    const res = await api.POST('/v1/auth/login', { body: { email, password, device: { platform: 'web' } } });
    if (!res.data) throw new Error('empty response');
    await saveSession(res.data);
    target = destination(res.data.user.locale, next);
  } catch (err) {
    return failure(locale, err, { email });
  }
  redirect(target);
}

export async function register(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const email = normalizeEmail(str(form, 'email'));
  const password = str(form, 'password');
  const dobParts = { day: str(form, 'day').trim(), month: str(form, 'month').trim(), year: str(form, 'year').trim() };
  const accepted = str(form, 'consent') === 'on';
  const termsVersion = str(form, 'termsVersion');
  const privacyNoticeVersion = str(form, 'privacyNoticeVersion');
  const timezone = str(form, 'timezone') || 'Asia/Kolkata';
  const values = { email, ...dobParts };
  const fields = fieldMessages(locale, {
    email: validateEmail(email),
    password: validateNewPassword(password, email),
    dob: validateDob(dobParts),
    consent: accepted ? null : 'consentRequired',
  });
  if (fields) return { status: 'error', fields, values };
  if (!termsVersion || !privacyNoticeVersion) {
    return { status: 'error', message: getDict(locale).auth.noticesFailed, values };
  }
  try {
    const api = await anonymousApi(locale);
    const res = await api.POST('/v1/auth/register', {
      body: {
        email,
        password,
        dob: parseDob(dobParts) ?? '',
        locale,
        timezone: timezone.slice(0, 64),
        consents: { termsVersion, privacyNoticeVersion },
        device: { platform: 'web' },
      },
    });
    if (!res.data) throw new Error('empty response');
    await saveSession(res.data);
  } catch (err) {
    return failure(locale, err, values);
  }
  redirect(localePath(locale, '/app'));
}

export async function forgotPassword(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const email = normalizeEmail(str(form, 'email'));
  const fields = fieldMessages(locale, { email: validateEmail(email) });
  if (fields) return { status: 'error', fields, values: { email } };
  try {
    const api = await anonymousApi(locale);
    await api.POST('/v1/auth/password/forgot', { body: { email } });
  } catch (err) {
    return failure(locale, err, { email });
  }
  redirect(`${localePath(locale, '/reset-password')}?email=${encodeURIComponent(email)}`);
}

export async function resetPassword(localeArg: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale = loc(localeArg);
  const email = normalizeEmail(str(form, 'email'));
  const code = str(form, 'code').trim();
  const newPassword = str(form, 'newPassword');
  const values = { email, code };
  const fields = fieldMessages(locale, {
    email: validateEmail(email),
    code: validateCode(code),
    newPassword: validateNewPassword(newPassword, email),
  });
  if (fields) return { status: 'error', fields, values };
  try {
    const api = await anonymousApi(locale);
    await api.POST('/v1/auth/password/reset', { body: { email, code, newPassword } });
  } catch (err) {
    return failure(locale, err, values);
  }
  return { status: 'success', message: getDict(locale).auth.resetDone };
}

/** Ends this browser's session (server-side too) and returns to the home page. */
export async function logout(localeArg: string): Promise<void> {
  const locale = loc(localeArg);
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    try {
      const api = await anonymousApi(locale);
      await api.POST('/v1/auth/logout', { body: { refreshToken } });
    } catch (err) {
      // The session is cleared locally either way; a failed server call only leaves a session
      // that expires on its own.
      if (!(err instanceof ApiError)) console.warn('logout failed', err);
    }
  }
  await clearSession();
  redirect(localePath(locale, '/'));
}

/** Signs out every session of the account, including this one. */
export async function logoutAll(localeArg: string): Promise<void> {
  const locale = loc(localeArg);
  try {
    const api = await sessionApi(locale);
    await api.POST('/v1/auth/logout-all');
  } catch {
    // Fall through: this browser is signed out regardless.
  }
  await clearSession();
  redirect(`${localePath(locale, '/login')}`);
}

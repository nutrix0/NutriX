'use server';

import { ApiError } from '@nutrix/api';
import { redirect } from 'next/navigation';
import { failure } from '@/lib/action';
import { str, type ActionResult } from '@/lib/action-result';
import { clearSession, names, sessionApi } from '@/lib/auth/session';
import { cookies } from 'next/headers';

/** A fresh authenticator (or recovery) code for the next 5 minutes of sensitive actions. */
export async function stepUpAction(form: FormData): Promise<ActionResult> {
  const code = str(form, 'code').replace(/\s/g, '');
  const recoveryCode = str(form, 'recoveryCode');
  if (!recoveryCode && !/^\d{6}$/.test(code))
    return { status: 'error', message: 'Enter the 6-digit code from your app.' };
  try {
    const api = await sessionApi();
    await api.POST('/v1/admin/step-up', { body: recoveryCode ? { recoveryCode } : { code } });
    return { status: 'success' };
  } catch (err) {
    if (err instanceof ApiError && (err.code === 'INVALID_CODE' || err.status === 400 || err.status === 401)) {
      if (err.status === 401 && err.code !== 'INVALID_CODE') return failure(err);
      return {
        status: 'error',
        message: 'That code didn’t work. Codes change every 30 seconds, and each one works once.',
      };
    }
    return failure(err);
  }
}

/** Ends the admin session on the API and this browser's cookies, then goes to sign-in. */
export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  const refreshToken = jar.get(names.refresh)?.value;
  try {
    const api = await sessionApi();
    await api.POST('/v1/admin/logout');
    if (refreshToken) await api.POST('/v1/auth/logout', { body: { refreshToken } });
  } catch {
    // Already ended on the server; clearing the cookies is what matters here.
  }
  await clearSession();
  redirect('/login?reason=signed_out_self');
}

/** Replaces the recovery codes (step-up); the new ones are shown once. */
export async function regenerateRecoveryCodes(): Promise<ActionResult> {
  try {
    const api = await sessionApi();
    const res = await api.POST('/v1/admin/recovery-codes');
    return {
      status: 'success',
      data: res.data?.recoveryCodes ?? [],
      message: 'New recovery codes. The old ones no longer work.',
    };
  } catch (err) {
    return failure(err);
  }
}

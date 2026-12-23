'use server';

import { ApiError } from '@nutrix/api';
import QRCode from 'qrcode';
import { errorMessage } from '@/lib/action';
import { str, type ActionResult } from '@/lib/action-result';
import { safeNext } from '@/lib/auth/cookies';
import { anonymousApi, clearMfaToken, mfaToken, saveMfaToken, saveSession } from '@/lib/auth/session';
import { homeFor } from '@/lib/permissions';

export type SignInStep = 'password' | 'enrol' | 'code';

interface Challenge {
  mfaToken: string;
  enrolmentRequired: boolean;
  passwordChangeRequired: boolean;
}

/** The next step for a challenge; the mfaToken stays in an httpOnly cookie, never in the page. */
async function nextStep(c: Challenge): Promise<ActionResult> {
  await saveMfaToken(c.mfaToken);
  const step: SignInStep = c.passwordChangeRequired ? 'password' : c.enrolmentRequired ? 'enrol' : 'code';
  return { status: 'success', data: { step } };
}

const expired: ActionResult = {
  status: 'error',
  message: 'This sign-in took too long. Start again with your password.',
  data: { restart: true },
};

function signInError(err: unknown): ActionResult {
  if (err instanceof ApiError) {
    if (err.code === 'INVALID_CREDENTIALS')
      return { status: 'error', message: 'That email and password don’t match a staff account.' };
    if (err.code === 'TOO_MANY_ATTEMPTS' || err.code === 'RATE_LIMITED')
      return { status: 'error', message: 'Too many attempts. Staff sign-in is paused for this account for a while.' };
    if (err.code === 'ACCOUNT_SUSPENDED')
      return { status: 'error', message: 'This account is suspended. Ask a super admin.' };
    if (err.code === 'INVALID_CODE')
      return {
        status: 'error',
        message: 'That code didn’t work. Use the current code from your app (each works once).',
      };
    if (err.status === 401 && /mfa|token/i.test(err.code ?? '')) return expired;
    if (err.code === 'VALIDATION_FAILED')
      return { status: 'error', message: errorMessage(err), fields: err.fieldErrors() };
  }
  return { status: 'error', message: errorMessage(err) };
}

export async function signInAction(form: FormData): Promise<ActionResult> {
  const email = str(form, 'email').toLowerCase();
  const password = (form.get('password') as string | null) ?? '';
  if (!email || !password) return { status: 'error', message: 'Enter your email and password.' };
  try {
    const api = await anonymousApi();
    const res = await api.POST('/v1/admin/auth/login', { body: { email, password } });
    return nextStep(res.data as Challenge);
  } catch (err) {
    return signInError(err);
  }
}

export async function changePasswordAction(form: FormData): Promise<ActionResult> {
  const token = await mfaToken();
  if (!token) return expired;
  const newPassword = (form.get('newPassword') as string | null) ?? '';
  const confirm = (form.get('confirmPassword') as string | null) ?? '';
  if (newPassword.length < 12)
    return {
      status: 'error',
      message: 'Use at least 12 characters.',
      fields: { newPassword: 'At least 12 characters' },
    };
  if (newPassword !== confirm)
    return { status: 'error', message: 'The two passwords don’t match.', fields: { confirmPassword: 'Doesn’t match' } };
  try {
    const api = await anonymousApi();
    const res = await api.POST('/v1/auth/mfa/password', { body: { mfaToken: token, newPassword } });
    return nextStep(res.data as Challenge);
  } catch (err) {
    return signInError(err);
  }
}

/** Starts authenticator enrolment: the QR code is drawn here, on the server. */
export async function startEnrolmentAction(): Promise<ActionResult> {
  const token = await mfaToken();
  if (!token) return expired;
  try {
    const api = await anonymousApi();
    const res = await api.POST('/v1/auth/mfa/enrol', { body: { mfaToken: token } });
    const { secret, otpauthUri } = res.data as { secret: string; otpauthUri: string };
    const svg = await QRCode.toString(otpauthUri, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
    return { status: 'success', data: { svg, secret: secret.replace(/(.{4})/g, '$1 ').trim() } };
  } catch (err) {
    return signInError(err);
  }
}

export async function verifyCodeAction(form: FormData): Promise<ActionResult> {
  const token = await mfaToken();
  if (!token) return expired;
  const code = str(form, 'code').replace(/\s/g, '');
  const recoveryCode = str(form, 'recoveryCode');
  if (!recoveryCode && !/^\d{6}$/.test(code))
    return { status: 'error', message: 'Enter the 6-digit code from your app.', fields: { code: '6 digits' } };
  try {
    const api = await anonymousApi();
    const res = await api.POST('/v1/auth/mfa/verify', {
      body: {
        mfaToken: token,
        ...(recoveryCode ? { recoveryCode } : { code }),
        device: { platform: 'web', model: 'NutriX admin' },
      },
    });
    const v = res.data!;
    await saveSession(v);
    await clearMfaToken();
    const next = safeNext(str(form, 'next'), homeFor(v.staff.permissions));
    return {
      status: 'success',
      data: { next, recoveryCodes: v.recoveryCodes ?? null, recoveryCodesRemaining: v.recoveryCodesRemaining },
    };
  } catch (err) {
    return signInError(err);
  }
}

export async function acceptInviteAction(form: FormData): Promise<ActionResult> {
  const token = str(form, 'token');
  const password = (form.get('password') as string | null) ?? '';
  const confirm = (form.get('confirmPassword') as string | null) ?? '';
  const dob = str(form, 'dob');
  if (password.length < 12)
    return { status: 'error', message: 'Use at least 12 characters.', fields: { password: 'At least 12 characters' } };
  if (password !== confirm)
    return { status: 'error', message: 'The two passwords don’t match.', fields: { confirmPassword: 'Doesn’t match' } };
  try {
    const api = await anonymousApi();
    const res = await api.POST('/v1/admin/auth/invite/accept', { body: { token, password, ...(dob ? { dob } : {}) } });
    return { status: 'success', data: res.data };
  } catch (err) {
    if (
      err instanceof ApiError &&
      (err.code === 'INVALID_LINK' || err.status === 400) &&
      err.code !== 'VALIDATION_FAILED'
    ) {
      return { status: 'error', message: 'This invitation link has expired or was already used. Ask for a new one.' };
    }
    return signInError(err);
  }
}

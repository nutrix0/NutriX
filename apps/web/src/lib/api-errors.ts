import { ApiError } from '@nutrix/api';
import { fmt, type Dict } from '@/i18n';
import { env } from './env';

/** Banner text for an API failure on the auth forms. */
export function authErrorMessage(err: unknown, d: Dict): string {
  const e = d.auth.errors;
  if (!(err instanceof ApiError)) return e.generic;
  switch (err.code) {
    case 'INVALID_CREDENTIALS':
      return e.invalidCredentials;
    case 'TOO_MANY_ATTEMPTS':
      return e.locked;
    case 'RATE_LIMITED':
      return e.rateLimited;
    case 'EMAIL_ALREADY_REGISTERED':
      return e.emailTaken;
    case 'NOTICE_VERSION_MISMATCH':
      return e.noticeChanged;
    case 'AGE_RESTRICTED':
      return e.underage;
    // Sign-in refuses suspended accounts with 403 ACCOUNT_SUSPENDED (FORBIDDEN on older servers).
    case 'ACCOUNT_SUSPENDED':
    case 'FORBIDDEN':
      return env.supportEmail ? `${e.suspended} ${fmt(e.suspendedContact, { email: env.supportEmail })}` : e.suspended;
    case 'INVALID_CODE':
      return e.codeWrong;
    case 'NETWORK_ERROR':
      return e.network;
    case 'VALIDATION_FAILED':
      return err.problem?.errors?.[0]?.message ?? e.generic;
    default:
      return err.problem?.detail ?? e.generic;
  }
}

/** Banner text for a dashboard action failure. */
export function appErrorMessage(err: unknown, d: Dict): string {
  if (!(err instanceof ApiError)) return d.app.errors.generic;
  if (err.code === 'NETWORK_ERROR' || err.status >= 500) return d.app.errors.network;
  if (err.code === 'INVALID_CREDENTIALS') return d.app.errors.wrongPassword;
  if (err.code === 'VALIDATION_FAILED') return err.problem?.errors?.[0]?.message ?? d.app.errors.validation;
  return err.problem?.detail ?? d.app.errors.generic;
}

/** Field errors from the API, keyed by field name. */
export const apiFieldErrors = (err: unknown): Record<string, string> =>
  err instanceof ApiError ? err.fieldErrors() : {};

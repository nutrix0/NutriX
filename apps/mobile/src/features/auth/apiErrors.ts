import { ApiError } from '@nutrix/api';

/**
 * Maps an API failure to a message key in the `auth` namespace (`apiErrors.*`) plus the server's
 * field errors. Unknown failures fall back to the server's own (localized) message.
 */
export function describeAuthError(err: unknown): {
  key: string | null;
  message: string | null;
  fields: Record<string, string>;
} {
  if (!(err instanceof ApiError)) return { key: 'unknown', message: null, fields: {} };
  const fields = err.fieldErrors();
  switch (err.code) {
    case 'NETWORK_ERROR':
      return { key: 'network', message: null, fields };
    case 'AGE_RESTRICTED':
      return { key: 'ageRestricted', message: null, fields };
    case 'EMAIL_ALREADY_REGISTERED':
      return { key: 'emailTaken', message: null, fields };
    case 'INVALID_CREDENTIALS':
      return { key: 'invalidCredentials', message: null, fields };
    case 'INVALID_CODE':
      return { key: 'invalidCode', message: null, fields };
    case 'RATE_LIMITED':
    case 'TOO_MANY_ATTEMPTS':
      return { key: 'rateLimited', message: null, fields };
    case 'NOTICE_VERSION_MISMATCH':
      return { key: 'noticeChanged', message: null, fields };
    case 'VALIDATION_FAILED':
      return { key: Object.keys(fields).length ? null : 'validation', message: null, fields };
    case 'ACCOUNT_SUSPENDED':
    case 'FORBIDDEN': // older servers
      return { key: 'suspended', message: err.message, fields };
    default:
      return { key: null, message: err.message, fields };
  }
}

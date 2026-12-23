import { ApiError } from '@nutrix/api';
import { describeAuthError } from '../apiErrors';

const problem = (status: number, code: string, extra: object = {}) =>
  new ApiError(status, { type: 't', title: 'Title', status, code, ...extra } as never);

describe('describeAuthError', () => {
  it('maps known codes to message keys', () => {
    expect(describeAuthError(problem(403, 'AGE_RESTRICTED')).key).toBe('ageRestricted');
    expect(describeAuthError(problem(409, 'EMAIL_ALREADY_REGISTERED')).key).toBe('emailTaken');
    expect(describeAuthError(problem(401, 'INVALID_CREDENTIALS')).key).toBe('invalidCredentials');
    expect(describeAuthError(problem(429, 'RATE_LIMITED')).key).toBe('rateLimited');
    expect(describeAuthError(new ApiError(0, null)).key).toBe('network');
    expect(describeAuthError(new Error('boom')).key).toBe('unknown');
  });
  it('passes field errors through and needs no banner when every error has a field', () => {
    const err = problem(400, 'VALIDATION_FAILED', {
      errors: [{ path: 'body.password', message: 'is too common; choose another' }],
    });
    expect(describeAuthError(err)).toEqual({
      key: null,
      message: null,
      fields: { password: 'is too common; choose another' },
    });
  });
  it('falls back to the server message for other codes', () => {
    expect(describeAuthError(problem(500, 'INTERNAL', { detail: 'Server error' }))).toMatchObject({
      key: null,
      message: 'Server error',
    });
  });
});

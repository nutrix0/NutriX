import { ApiError } from '@nutrix/api';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
const api = { POST: vi.fn() };
vi.mock('@/lib/auth/session', () => {
  return {
    sessionApi: async () => api,
    isSignedOutError: (e: unknown) => e instanceof ApiError && e.status === 401,
    signedOutReason: (e: ApiError) =>
      e.code === 'ADMIN_SESSION_EXPIRED' ? 'expired' : e.code === 'MFA_REQUIRED' ? 'mfa' : 'signed_out',
  };
});

const { adminAction, failure, errorMessage } = await import('@/lib/action');
const { revalidatePath } = await import('next/cache');

const problem = (status: number, code: string, extra: object = {}) =>
  new ApiError(status, { type: 'x', title: code, status, code, ...extra } as never);

describe('failure()', () => {
  it('turns 403 STEP_UP_REQUIRED into a step-up request, so the form asks for a code and retries', () => {
    expect(failure(problem(403, 'STEP_UP_REQUIRED')).status).toBe('stepUp');
  });
  it('sends expired or MFA-less sessions back to sign-in with a reason', () => {
    expect(failure(problem(401, 'ADMIN_SESSION_EXPIRED'))).toEqual({ status: 'signedOut', reason: 'expired' });
    expect(failure(problem(401, 'MFA_REQUIRED'))).toEqual({ status: 'signedOut', reason: 'mfa' });
  });
  it('explains an ETag conflict and the four-eyes rule', () => {
    expect(errorMessage(problem(412, 'PRECONDITION_FAILED'))).toMatch(/changed this meanwhile/);
    expect(failure(problem(403, 'FORBIDDEN', { detail: 'You authored this revision' })).message).toBe(
      'You authored this revision',
    );
  });
  it('maps validation errors to fields', () => {
    const r = failure(problem(400, 'VALIDATION_FAILED', { errors: [{ path: 'reason', message: 'Too short' }] }));
    expect(r.status).toBe('error');
    expect(r.message).toBe('Too short');
  });
});

describe('adminAction()', () => {
  it('revalidates the listed pages and merges what the call returns', async () => {
    const r = await adminAction(async () => ({ data: { n: 1 } }), { revalidate: ['/users/1'], message: 'Done.' });
    expect(r).toEqual({ status: 'success', message: 'Done.', data: { n: 1 } });
    expect(revalidatePath).toHaveBeenCalledWith('/users/1', 'page');
  });
  it('returns stepUp without revalidating when the API wants a fresh code', async () => {
    vi.mocked(revalidatePath).mockClear();
    const r = await adminAction(
      async () => {
        throw problem(403, 'STEP_UP_REQUIRED');
      },
      { revalidate: ['/x'] },
    );
    expect(r.status).toBe('stepUp');
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

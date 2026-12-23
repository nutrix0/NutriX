import 'server-only';
import { ApiError, type NutrixClient } from '@nutrix/api';
import { revalidatePath } from 'next/cache';
import type { ActionResult } from './action-result';
import { isSignedOutError, sessionApi, signedOutReason } from './auth/session';

/** Human text for an API failure in the dashboard. */
export function errorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Something went wrong. Try again.';
  if (err.status === 0 || err.code === 'NETWORK_ERROR') return 'The NutriX API can’t be reached right now.';
  switch (err.code) {
    case 'PRECONDITION_FAILED':
      return 'Someone else changed this meanwhile. Reload to see their version, then make your change again.';
    case 'FORBIDDEN':
      return err.problem?.detail ?? 'Your role doesn’t allow this.';
    case 'RATE_LIMITED':
      return 'Too many attempts. Wait a minute and try again.';
    case 'VALIDATION_FAILED':
      return err.problem?.errors?.[0]?.message ?? 'Check the highlighted fields.';
    default:
      if (err.status >= 500) return 'The API failed. Try again; if it keeps happening, check the API logs.';
      return err.problem?.detail ?? err.problem?.title ?? 'That didn’t work.';
  }
}

/** Maps an error to an action result: step-up and sign-out are handled by the form. */
export function failure(err: unknown): ActionResult {
  if (err instanceof ApiError) {
    if (err.status === 403 && err.code === 'STEP_UP_REQUIRED') {
      return { status: 'stepUp', message: 'Confirm it’s you with a code from your authenticator app.' };
    }
    if (isSignedOutError(err)) return { status: 'signedOut', reason: signedOutReason(err) };
    if (err.code === 'VALIDATION_FAILED') {
      return { status: 'error', message: errorMessage(err), fields: err.fieldErrors() };
    }
  }
  return { status: 'error', message: errorMessage(err) };
}

/**
 * Runs an audited admin write. On success the listed paths are revalidated so the page shows the
 * change. Step-up (403 STEP_UP_REQUIRED) comes back as `stepUp`: the form asks for a code and retries.
 */
export async function adminAction(
  call: (api: NutrixClient) => Promise<Omit<ActionResult, 'status'> | void>,
  opts: { revalidate?: string[]; message?: string } = {},
): Promise<ActionResult> {
  try {
    const api = await sessionApi();
    const extra = (await call(api)) ?? {};
    for (const p of opts.revalidate ?? []) revalidatePath(p, 'page');
    return { status: 'success', message: opts.message, ...extra };
  } catch (err) {
    return failure(err);
  }
}

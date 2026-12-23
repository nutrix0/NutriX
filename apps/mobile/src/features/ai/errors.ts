import { ApiError } from '@nutrix/api';
import { CoachSendError } from '@/features/coach/streamClient';

export type AiErrorKind = 'unavailable' | 'consent' | 'quota' | 'busy' | 'network' | 'reused' | 'other';

export interface AiErrorView {
  kind: AiErrorKind;
  /** Seconds until it may work again (503 budget, 429). */
  retryAfterSec: number | null;
  /** When the allowance resets (ISO). */
  resetAt: string | null;
  retryable: boolean;
  /** Server detail, used only for "other". */
  detail: string | null;
}

/** Maps a failure from the coach or AI endpoints to what the screen should say and offer. */
export function aiErrorView(err: unknown): AiErrorView {
  const base = { retryAfterSec: null, resetAt: null, detail: null } as const;
  if (err instanceof CoachSendError) {
    const v = { ...base, retryAfterSec: err.retryAfterSec, resetAt: err.quotaResetAt, detail: err.detail };
    if (err.status === 0) return { ...v, kind: 'network', retryable: true };
    if (err.code === 'AI_UNAVAILABLE') return { ...v, kind: 'unavailable', retryable: err.retryable };
    if (err.code === 'CONSENT_REQUIRED') return { ...v, kind: 'consent', retryable: false };
    if (err.code === 'AI_QUOTA_EXCEEDED' || err.code === 'RATE_LIMITED')
      return { ...v, kind: 'quota', retryable: false };
    if (err.code === 'IDEMPOTENCY_IN_PROGRESS') return { ...v, kind: 'busy', retryable: true };
    if (err.code === 'IDEMPOTENCY_KEY_REUSED') return { ...v, kind: 'reused', retryable: false };
    if (err.code === 'INTERRUPTED') return { ...v, kind: 'network', retryable: true };
    return { ...v, kind: 'other', retryable: err.retryable };
  }
  if (err instanceof ApiError) {
    const v = { ...base, detail: err.problem?.detail ?? null };
    if (err.status === 0) return { ...v, kind: 'network', retryable: true };
    if (err.code === 'CONSENT_REQUIRED') return { ...v, kind: 'consent', retryable: false };
    if (err.code === 'RATE_LIMITED' || (err.code as string) === 'AI_QUOTA_EXCEEDED')
      return { ...v, kind: 'quota', retryable: false };
    if ((err.code as string) === 'AI_UNAVAILABLE') return { ...v, kind: 'unavailable', retryable: true };
    if (err.code === 'IDEMPOTENCY_IN_PROGRESS') return { ...v, kind: 'busy', retryable: true };
    return { ...v, kind: 'other', retryable: err.status >= 500 };
  }
  return { ...base, kind: 'other', retryable: false };
}

import type { Schemas } from '@nutrix/api';

export type AiJob = Schemas['AiJob'];
export type FallbackReason = NonNullable<NonNullable<AiJob['result']>['fallbackReason']>;

/** Generation flow as the screen sees it. */
export type GenerationState =
  | { phase: 'idle' }
  | { phase: 'starting'; key: string }
  | { phase: 'polling'; key: string; job: AiJob }
  | { phase: 'done'; job: AiJob; planId: string; mode: 'ai' | 'template'; fallbackReason: FallbackReason | null }
  | { phase: 'failed'; key: string | null; error: unknown; job: AiJob | null };

export type GenerationAction =
  { type: 'start'; key: string } | { type: 'job'; job: AiJob } | { type: 'error'; error: unknown } | { type: 'reset' };

export const POLL_MS = 1500;
/** Stop polling after this long and let the user check back (the job keeps running on the server). */
export const POLL_TIMEOUT_MS = 3 * 60_000;

export function generationReducer(state: GenerationState, action: GenerationAction): GenerationState {
  switch (action.type) {
    case 'reset':
      return { phase: 'idle' };
    case 'start':
      return { phase: 'starting', key: action.key };
    case 'error':
      return {
        phase: 'failed',
        key: 'key' in state ? state.key : null,
        error: action.error,
        job: 'job' in state ? state.job : null,
      };
    case 'job': {
      const { job } = action;
      const key = 'key' in state && state.key ? state.key : '';
      if (job.status === 'succeeded' && job.result) {
        return {
          phase: 'done',
          job,
          planId: job.result.planId,
          mode: job.result.mode,
          fallbackReason: job.result.fallbackReason,
        };
      }
      if (job.status === 'failed' || (job.status === 'succeeded' && !job.result)) {
        return { phase: 'failed', key: key || null, error: job.error ?? null, job };
      }
      return { phase: 'polling', key, job };
    }
  }
}

/** True while the screen should keep polling. */
export const isPolling = (s: GenerationState) => s.phase === 'starting' || s.phase === 'polling';

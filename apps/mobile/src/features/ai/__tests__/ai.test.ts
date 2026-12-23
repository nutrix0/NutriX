import { ApiError } from '@nutrix/api';
import { CoachSendError } from '@/features/coach/streamClient';
import { aiErrorView } from '../errors';
import { generationReducer, isPolling, type AiJob, type GenerationState } from '../jobs';
import { isAiEnabled, quotaFor, type AiStatus } from '../status';

const status = (over: Partial<AiStatus> = {}): AiStatus => ({
  enabled: true,
  reason: null,
  tier: 'free',
  quotas: [
    { feature: 'coach_chat', period: 'day', limit: 10, used: 2, remaining: 8, resetAt: '2026-12-24T00:00:00.000Z' },
    { feature: 'meal_plan', period: 'week', limit: 1, used: 0, remaining: 1, resetAt: '2026-12-28T00:00:00.000Z' },
    {
      feature: 'coach_chat',
      period: 'month',
      limit: 400,
      used: 398,
      remaining: 2,
      resetAt: '2027-01-01T00:00:00.000Z',
    },
  ],
  ...over,
});

describe('AI status gating', () => {
  it('shows AI only when the server confirms it is enabled', () => {
    expect(isAiEnabled(status(), null)).toBe(true);
    expect(isAiEnabled(status({ enabled: false, reason: 'not_configured' }), null)).toBe(false);
    expect(isAiEnabled(undefined, null)).toBe(false); // still loading
    expect(isAiEnabled(status(), new ApiError(0, null, 'Network error'))).toBe(false);
  });

  it('picks the tightest quota for a feature', () => {
    expect(quotaFor(status(), 'coach_chat')?.remaining).toBe(2);
    expect(quotaFor(status(), 'workout_plan')).toBeNull();
  });
});

const job = (over: Partial<AiJob>): AiJob =>
  ({
    id: 'j1',
    kind: 'meal_plan',
    status: 'running',
    stage: 'generating',
    progress: 40,
    result: null,
    error: null,
    createdAt: 'x',
    updatedAt: 'x',
    finishedAt: null,
    ...over,
  }) as AiJob;

describe('generationReducer', () => {
  it('goes idle → starting → polling → done (AI plan)', () => {
    let s: GenerationState = { phase: 'idle' };
    s = generationReducer(s, { type: 'start', key: 'gen-1' });
    expect(isPolling(s)).toBe(true);
    s = generationReducer(s, { type: 'job', job: job({}) });
    expect(s).toMatchObject({ phase: 'polling', key: 'gen-1' });
    s = generationReducer(s, {
      type: 'job',
      job: job({
        status: 'succeeded',
        stage: 'done',
        progress: 100,
        result: { planId: 'p1', mode: 'ai', model: 'm', promptVersion: 'v1', fallbackReason: null, attempts: 1 },
      }),
    });
    expect(s).toEqual(expect.objectContaining({ phase: 'done', planId: 'p1', mode: 'ai', fallbackReason: null }));
    expect(isPolling(s)).toBe(false);
  });

  it('reports the standard-plan fallback honestly (AI off: already succeeded on create)', () => {
    const s = generationReducer(
      { phase: 'starting', key: 'gen-2' },
      {
        type: 'job',
        job: job({
          status: 'succeeded',
          result: {
            planId: 'p2',
            mode: 'template',
            model: null,
            promptVersion: null,
            fallbackReason: 'ai_unavailable',
            attempts: 0,
          },
        }),
      },
    );
    expect(s).toMatchObject({ phase: 'done', mode: 'template', fallbackReason: 'ai_unavailable' });
  });

  it('keeps the key on failures so a network retry can reuse it', () => {
    const err = new ApiError(0, null, 'Network error');
    const s = generationReducer({ phase: 'starting', key: 'gen-3' }, { type: 'error', error: err });
    expect(s).toMatchObject({ phase: 'failed', key: 'gen-3', error: err });
    const failedJob = generationReducer(
      { phase: 'polling', key: 'gen-4', job: job({}) },
      { type: 'job', job: job({ status: 'failed', error: { code: 'X', message: 'y' } }) },
    );
    expect(failedJob).toMatchObject({ phase: 'failed', key: 'gen-4' });
    expect(generationReducer(failedJob, { type: 'reset' })).toEqual({ phase: 'idle' });
  });
});

describe('aiErrorView', () => {
  const problem = (status: number, code: string) =>
    new ApiError(status, { type: 't', title: 't', status, code } as never);

  it('maps coach send errors', () => {
    expect(aiErrorView(new CoachSendError(503, 'AI_UNAVAILABLE', true, null, 3600))).toMatchObject({
      kind: 'unavailable',
      retryAfterSec: 3600,
    });
    expect(aiErrorView(new CoachSendError(403, 'CONSENT_REQUIRED', false))).toMatchObject({
      kind: 'consent',
      retryable: false,
    });
    expect(
      aiErrorView(new CoachSendError(429, 'AI_QUOTA_EXCEEDED', true, null, 60, '2026-12-24T00:00:00.000Z')),
    ).toMatchObject({ kind: 'quota', resetAt: '2026-12-24T00:00:00.000Z' });
    expect(aiErrorView(new CoachSendError(0, 'NETWORK_ERROR', true))).toMatchObject({
      kind: 'network',
      retryable: true,
    });
    expect(aiErrorView(new CoachSendError(409, 'IDEMPOTENCY_IN_PROGRESS', true))).toMatchObject({ kind: 'busy' });
    expect(aiErrorView(new CoachSendError(422, 'IDEMPOTENCY_KEY_REUSED', false))).toMatchObject({ kind: 'reused' });
  });

  it('maps API client errors from the generate endpoints', () => {
    expect(aiErrorView(problem(403, 'CONSENT_REQUIRED')).kind).toBe('consent');
    expect(aiErrorView(problem(429, 'AI_QUOTA_EXCEEDED')).kind).toBe('quota');
    expect(aiErrorView(new ApiError(0, null, 'Network error')).kind).toBe('network');
    expect(aiErrorView(problem(500, 'INTERNAL'))).toMatchObject({ kind: 'other', retryable: true });
    expect(aiErrorView(new Error('boom')).kind).toBe('other');
  });
});

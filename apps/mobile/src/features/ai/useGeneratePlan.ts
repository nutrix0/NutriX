import { data } from '@nutrix/api';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { api } from '@/api/client';
import { queryClient } from '@/api/query';
import { ulid } from '@/lib/ulid';
import { aiErrorView } from './errors';
import { generationReducer, isPolling, POLL_MS, POLL_TIMEOUT_MS, type AiJob } from './jobs';
import { aiKeys } from './status';

export type PlanKind = 'meal_plan' | 'workout_plan';

async function startJob(kind: PlanKind, key: string): Promise<AiJob> {
  const params = { header: { 'Idempotency-Key': key } };
  return kind === 'meal_plan'
    ? data(await api.POST('/v1/meal-plans/generate', { params }))
    : data(await api.POST('/v1/workout-plans/generate', { params }));
}

function invalidateFor(kind: PlanKind) {
  void queryClient.invalidateQueries({ queryKey: aiKeys.status });
  void queryClient.invalidateQueries({ queryKey: kind === 'meal_plan' ? ['nutrition'] : ['workouts'] });
}

/** Starts an AI plan job and polls it to the end. Retrying after a network failure reuses the key. */
export function useGeneratePlan(kind: PlanKind) {
  const [state, dispatch] = useReducer(generationReducer, { phase: 'idle' });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const start = useCallback(async () => {
    // Reuse the key only when the last attempt may have reached the server without an answer.
    const reuse = state.phase === 'failed' && state.key && aiErrorView(state.error).kind === 'network';
    const key = reuse && state.phase === 'failed' && state.key ? state.key : `gen-${ulid()}`;
    dispatch({ type: 'start', key });
    try {
      const job = await startJob(kind, key);
      if (alive.current) dispatch({ type: 'job', job });
    } catch (error) {
      if (alive.current) dispatch({ type: 'error', error });
      void queryClient.invalidateQueries({ queryKey: aiKeys.status });
    }
  }, [kind, state]);

  const jobId = state.phase === 'polling' ? state.job.id : null;
  useEffect(() => {
    if (!jobId) return;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const job = data(await api.GET('/v1/ai/jobs/{id}', { params: { path: { id: jobId } } }));
        if (!alive.current) return;
        dispatch({ type: 'job', job });
        if ((job.status === 'queued' || job.status === 'running') && Date.now() - startedAt < POLL_TIMEOUT_MS) {
          timer = setTimeout(poll, POLL_MS);
        } else if (job.status === 'queued' || job.status === 'running') {
          dispatch({ type: 'error', error: new Error('timeout') });
        }
      } catch (error) {
        if (alive.current) dispatch({ type: 'error', error });
      }
    };
    timer = setTimeout(poll, POLL_MS);
    return () => clearTimeout(timer);
  }, [jobId]);

  useEffect(() => {
    if (state.phase === 'done') invalidateFor(kind);
  }, [state.phase, kind]);

  return { state, start, reset: () => dispatch({ type: 'reset' }), busy: isPolling(state) };
}

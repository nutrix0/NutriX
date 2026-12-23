import { data, type Schemas } from '@nutrix/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys, queryClient } from '@/api/query';
import { storage } from '@/lib/storage';
import type { StepBodies } from './forms';
import type { StepId } from './options';

export type OnboardingState = Schemas['OnboardingState'];

export function useOnboardingState() {
  return useQuery({
    queryKey: keys.onboarding,
    queryFn: async () => data(await api.GET('/v1/onboarding')),
  });
}

async function patchStep<S extends StepId>(step: S, body: StepBodies[S]): Promise<OnboardingState> {
  // One call per step keeps the request types exact.
  switch (step) {
    case 'basics':
      return data(await api.PATCH('/v1/onboarding/steps/basics', { body: body as StepBodies['basics'] }));
    case 'body':
      return data(await api.PATCH('/v1/onboarding/steps/body', { body: body as StepBodies['body'] }));
    case 'goal':
      return data(await api.PATCH('/v1/onboarding/steps/goal', { body: body as StepBodies['goal'] }));
    case 'activity':
      return data(await api.PATCH('/v1/onboarding/steps/activity', { body: body as StepBodies['activity'] }));
    case 'workout':
      return data(await api.PATCH('/v1/onboarding/steps/workout', { body: body as StepBodies['workout'] }));
    case 'diet':
      return data(await api.PATCH('/v1/onboarding/steps/diet', { body: body as StepBodies['diet'] }));
    default:
      return data(await api.PATCH('/v1/onboarding/steps/lifestyle', { body: body as StepBodies['lifestyle'] }));
  }
}

/** Saves one step. After onboarding, a save also recalculates targets on the server. */
export function useSaveStep() {
  return useMutation({
    mutationFn: ({ step, body }: { step: StepId; body: StepBodies[StepId] }) => patchStep(step, body),
    onSuccess: (state) => {
      queryClient.setQueryData(keys.onboarding, state);
      void queryClient.invalidateQueries({ queryKey: keys.profile });
      if (state.completed) {
        void queryClient.invalidateQueries({ queryKey: ['targets'] });
        void queryClient.invalidateQueries({ queryKey: ['workouts'] });
      }
    },
  });
}

export function useCompleteOnboarding() {
  return useMutation({
    mutationFn: async () => data(await api.POST('/v1/onboarding/complete')),
    onSuccess: (state) => {
      queryClient.setQueryData(keys.onboarding, state);
      void queryClient.invalidateQueries({ queryKey: ['targets'] });
    },
  });
}

const SKIPPED_KEY = 'nutrix.onboarding.skipped';

/** Optional steps the user chose to skip on this phone (so resume doesn't keep asking). */
export const skippedSteps = {
  get: async () => (await storage.get<string[]>(SKIPPED_KEY)) ?? [],
  add: async (id: string) => {
    const current = await skippedSteps.get();
    if (!current.includes(id)) await storage.set(SKIPPED_KEY, [...current, id]);
  },
  clear: () => storage.remove(SKIPPED_KEY),
};

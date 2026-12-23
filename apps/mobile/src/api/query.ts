import { ApiError, isRetryable } from '@nutrix/api';
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 24 * 60 * 60_000,
      // Retry only what can succeed later (offline, 429, 5xx); never 4xx.
      retry: (count, err) => count < 2 && isRetryable(err),
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
});

/** Query keys in one place so invalidation stays consistent. */
export const keys = {
  me: ['me'] as const,
  onboarding: ['onboarding'] as const,
  profile: ['profile'] as const,
  consents: ['consents'] as const,
  healthQuestionnaire: ['health', 'questionnaire'] as const,
  healthProfile: ['health', 'profile'] as const,
  targets: ['targets', 'current'] as const,
  targetsHistory: ['targets', 'history'] as const,
  activePlan: ['workouts', 'plan', 'active'] as const,
  plans: ['workouts', 'plans'] as const,
  plan: (id: string) => ['workouts', 'plan', id] as const,
  today: ['workouts', 'today'] as const,
  calendar: (from: string, to: string) => ['workouts', 'calendar', from, to] as const,
  sessions: ['workouts', 'sessions'] as const,
  session: (id: string) => ['workouts', 'session', id] as const,
  records: ['workouts', 'records'] as const,
  volume: (weeks: number) => ['workouts', 'volume', weeks] as const,
  exercises: (params: object) => ['exercises', params] as const,
  exercise: (idOrSlug: string) => ['exercise', idOrSlug] as const,
  exerciseHistory: (idOrSlug: string) => ['exercise', idOrSlug, 'history'] as const,
  legal: (doc: string) => ['legal', doc] as const,
  sessionsList: ['auth', 'sessions'] as const,
};

/** A message to show for an error, localized by the caller's `t`. */
export function errorMessage(err: unknown, t: (key: string) => string): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return t('common:states.networkError');
    return err.message;
  }
  return t('common:states.error');
}

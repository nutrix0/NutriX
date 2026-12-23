import { ApiError, data, isRetryable } from '@nutrix/api';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys, queryClient } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { addDays, localDate } from '@/lib/dates';
import { storage } from '@/lib/storage';
import { todayFromPlan, weekdayOf } from './offlineToday';
import { fromApi, type TodayWorkout, type WorkoutPlan, type WorkoutSession } from './types';

const todayKey = (uid: string) => `nutrix.workouts.today.${uid}`;
const planKey = (uid: string) => `nutrix.workouts.plan.${uid}`;

export interface TodayResult {
  today: TodayWorkout | null;
  /** No active plan on the server (404 NO_ACTIVE_PLAN). */
  noPlan: boolean;
  /** Served from this phone because the server couldn't be reached. */
  offline: boolean;
}

function useUserId(): string {
  const { state } = useAuth();
  return state.status === 'signedIn' ? state.user.id : 'anon';
}

/** Today's workout; falls back to the last copy (or the cached plan) when offline. */
export function useTodayWorkout() {
  const uid = useUserId();
  return useQuery({
    queryKey: keys.today,
    queryFn: async (): Promise<TodayResult> => {
      try {
        const today = fromApi<TodayWorkout>(data(await api.GET('/v1/workouts/today')));
        void storage.set(todayKey(uid), today);
        return { today, noPlan: false, offline: false };
      } catch (err) {
        if (err instanceof ApiError && err.code === 'NO_ACTIVE_PLAN')
          return { today: null, noPlan: true, offline: false };
        if (!isRetryable(err)) throw err;
        const date = localDate();
        const cached = await storage.get<TodayWorkout>(todayKey(uid));
        if (cached?.date === date) return { today: cached, noPlan: false, offline: true };
        const plan = await storage.get<WorkoutPlan>(planKey(uid));
        if (plan) return { today: todayFromPlan(plan, date), noPlan: false, offline: true };
        throw err;
      }
    },
    networkMode: 'always',
  });
}

/** The active plan (null if none); cached on the phone for offline use. */
export function useActivePlan() {
  const uid = useUserId();
  return useQuery({
    queryKey: keys.activePlan,
    queryFn: async (): Promise<{ plan: WorkoutPlan | null; offline: boolean }> => {
      try {
        const plan = fromApi<WorkoutPlan>(data(await api.GET('/v1/workout-plans/active')));
        void storage.set(planKey(uid), plan);
        return { plan, offline: false };
      } catch (err) {
        if (err instanceof ApiError && err.code === 'NO_ACTIVE_PLAN') return { plan: null, offline: false };
        if (!isRetryable(err)) throw err;
        const plan = await storage.get<WorkoutPlan>(planKey(uid));
        if (plan) return { plan, offline: true };
        throw err;
      }
    },
    networkMode: 'always',
  });
}

export function usePlan(id: string | undefined) {
  return useQuery({
    queryKey: keys.plan(id ?? ''),
    enabled: !!id,
    queryFn: async () =>
      fromApi<WorkoutPlan>(data(await api.GET('/v1/workout-plans/{id}', { params: { path: { id: id ?? '' } } }))),
  });
}

export function usePlanList() {
  return useQuery({
    queryKey: keys.plans,
    queryFn: async () => data(await api.GET('/v1/workout-plans', { params: { query: { limit: 20 } } })),
  });
}

/** Monday-to-Sunday dates of the week containing `date`. */
export function weekOf(date: string): { from: string; to: string } {
  const offset = (weekdayOf(date) + 6) % 7;
  const from = addDays(date, -offset);
  return { from, to: addDays(from, 6) };
}

export function useCalendar(from: string, to: string) {
  return useQuery({
    queryKey: keys.calendar(from, to),
    queryFn: async () => data(await api.GET('/v1/workouts/calendar', { params: { query: { from, to } } })),
  });
}

export function useRecords() {
  return useQuery({ queryKey: keys.records, queryFn: async () => data(await api.GET('/v1/personal-records')) });
}

export function useVolume(weeks = 4) {
  return useQuery({
    queryKey: keys.volume(weeks),
    queryFn: async () => data(await api.GET('/v1/workouts/volume', { params: { query: { weeks } } })),
  });
}

export function useSessionList() {
  return useInfiniteQuery({
    queryKey: keys.sessions,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) =>
      data(
        await api.GET('/v1/workout-sessions', {
          params: { query: { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useSession(id: string) {
  return useQuery({
    queryKey: keys.session(id),
    queryFn: async () =>
      fromApi<WorkoutSession>(data(await api.GET('/v1/workout-sessions/{id}', { params: { path: { id } } }))),
  });
}

export function useExercise(idOrSlug: string) {
  return useQuery({
    queryKey: keys.exercise(idOrSlug),
    queryFn: async () => data(await api.GET('/v1/exercises/{idOrSlug}', { params: { path: { idOrSlug } } })),
  });
}

export function useExerciseHistory(idOrSlug: string) {
  return useQuery({
    queryKey: keys.exerciseHistory(idOrSlug),
    queryFn: async () =>
      data(await api.GET('/v1/exercises/{idOrSlug}/history', { params: { path: { idOrSlug }, query: { limit: 20 } } })),
  });
}

export function useAlternatives(planId: string, itemId: string) {
  return useQuery({
    queryKey: ['workouts', 'alternatives', planId, itemId],
    queryFn: async () =>
      data(
        await api.GET('/v1/workout-plans/{id}/items/{itemId}/alternatives', {
          params: { path: { id: planId, itemId } },
        }),
      ),
  });
}

export function useExerciseSearch(q: string) {
  const params = { q: q.trim() || undefined, suitableOnly: 'true' as const, limit: 30 };
  return useQuery({
    queryKey: keys.exercises(params),
    queryFn: async () => data(await api.GET('/v1/exercises', { params: { query: params } })),
    staleTime: 5 * 60_000,
  });
}

function invalidatePlans() {
  for (const key of [keys.activePlan, keys.plans, keys.today, ['workouts', 'calendar'], ['workouts', 'plan']]) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

export function useRebuildPlan() {
  return useMutation({
    mutationFn: async () => fromApi<WorkoutPlan>(data(await api.POST('/v1/workout-plans/from-template'))),
    onSuccess: invalidatePlans,
  });
}

export function useActivatePlan() {
  return useMutation({
    mutationFn: async (id: string) =>
      data(await api.POST('/v1/workout-plans/{id}/activate', { params: { path: { id } } })),
    onSuccess: invalidatePlans,
  });
}

export function useDeletePlan() {
  return useMutation({
    mutationFn: async (id: string) => {
      await api.DELETE('/v1/workout-plans/{id}', { params: { path: { id } } });
    },
    onSuccess: invalidatePlans,
  });
}

export function useSwapInPlan() {
  return useMutation({
    mutationFn: async (v: { planId: string; itemId: string; exerciseId: string; etag?: string }) =>
      fromApi<WorkoutPlan>(
        data(
          await api.POST('/v1/workout-plans/{id}/items/{itemId}/swap', {
            params: { path: { id: v.planId, itemId: v.itemId }, header: v.etag ? { 'If-Match': v.etag } : {} },
            body: { exerciseId: v.exerciseId },
          }),
        ),
      ),
    onSuccess: (plan) => {
      queryClient.setQueryData(keys.plan(plan.id), plan);
      invalidatePlans();
    },
  });
}

export function useDeleteSession() {
  return useMutation({
    mutationFn: async (id: string) => {
      await api.DELETE('/v1/workout-sessions/{id}', { params: { path: { id } } });
    },
    onSuccess: () => {
      for (const key of [
        keys.sessions,
        keys.records,
        keys.today,
        ['workouts', 'volume'],
        ['workouts', 'calendar'],
        ['exercise'],
      ]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}

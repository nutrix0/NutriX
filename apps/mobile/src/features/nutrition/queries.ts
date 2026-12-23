import { ApiError, data, isRetryable } from '@nutrix/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { queryClient } from '@/api/query';
import { storage } from '@/lib/storage';
import { nutritionKeys } from './keys';
import { dayFromPlan } from './merge';
import { useUserId } from './sync';
import type { MealPlan, MealSlot, NutritionDay } from './types';

const dayKey = (uid: string, date: string) => `nutrix.nutrition.day.${uid}.${date}`;
const planKey = (uid: string) => `nutrix.nutrition.plan.${uid}`;

export interface DayResult {
  day: NutritionDay;
  /** Served from this phone because the server couldn't be reached. */
  offline: boolean;
}

/** One day's log + plan; falls back to the last copy on this phone, then to the cached weekly plan. */
export function useNutritionDay(date: string) {
  const uid = useUserId() ?? 'anon';
  return useQuery({
    queryKey: nutritionKeys.day(date),
    queryFn: async (): Promise<DayResult> => {
      try {
        const day = data(await api.GET('/v1/nutrition/day', { params: { query: { date } } }));
        void storage.set(dayKey(uid, date), day);
        return { day, offline: false };
      } catch (err) {
        if (!isRetryable(err)) throw err;
        const cached = await storage.get<NutritionDay>(dayKey(uid, date));
        if (cached) return { day: cached, offline: true };
        const plan = await storage.get<MealPlan>(planKey(uid));
        const fromPlan = plan ? dayFromPlan(plan, date) : null;
        if (fromPlan) return { day: fromPlan, offline: true };
        throw err;
      }
    },
    networkMode: 'always',
  });
}

export interface PlanResult {
  plan: MealPlan;
  offline: boolean;
}

/** This week's meal plan (the server builds it on first use each week); cached for offline use. */
export function useCurrentMealPlan() {
  const uid = useUserId() ?? 'anon';
  return useQuery({
    queryKey: nutritionKeys.plan,
    queryFn: async (): Promise<PlanResult> => {
      try {
        const plan = data(await api.GET('/v1/meal-plans/current'));
        void storage.set(planKey(uid), plan);
        return { plan, offline: false };
      } catch (err) {
        if (!isRetryable(err)) throw err;
        const plan = await storage.get<MealPlan>(planKey(uid));
        if (plan) return { plan, offline: true };
        throw err;
      }
    },
    networkMode: 'always',
  });
}

/** After a plan change: new plan in the cache, days refetched (their planned meals changed). */
function planChanged(uid: string, plan: MealPlan) {
  queryClient.setQueryData<PlanResult>(nutritionKeys.plan, { plan, offline: false });
  void storage.set(planKey(uid), plan);
  void queryClient.invalidateQueries({ queryKey: nutritionKeys.days });
  void queryClient.invalidateQueries({ queryKey: ['nutrition', 'alternatives'] });
  void queryClient.invalidateQueries({ queryKey: ['nutrition', 'shopping'] });
}

export function useRegeneratePlan() {
  const uid = useUserId() ?? 'anon';
  return useMutation({
    mutationFn: async () => data(await api.POST('/v1/meal-plans/regenerate')),
    onSuccess: (plan) => planChanged(uid, plan),
  });
}

export interface ItemRef {
  planId: string;
  date: string;
  slot: MealSlot;
  index: number;
}

export function useAlternatives(ref: ItemRef | null) {
  return useQuery({
    queryKey: ref
      ? nutritionKeys.alternatives(ref.planId, ref.date, ref.slot, ref.index)
      : ['nutrition', 'alternatives', 'none'],
    enabled: !!ref,
    queryFn: async () =>
      data(
        await api.GET('/v1/meal-plans/{id}/days/{date}/meals/{slot}/items/{index}/alternatives', {
          params: { path: { id: ref!.planId, date: ref!.date, slot: ref!.slot, index: ref!.index } },
        }),
      ),
  });
}

/** Thrown when the plan changed elsewhere (412): the screen refetches and asks the user to pick again. */
export class PlanChangedError extends Error {}

export function useSwapItem() {
  const uid = useUserId() ?? 'anon';
  return useMutation({
    mutationFn: async (o: ItemRef & { etag: string; itemId: string }) => {
      try {
        return data(
          await api.POST('/v1/meal-plans/{id}/days/{date}/meals/{slot}/items/{index}/swap', {
            params: {
              path: { id: o.planId, date: o.date, slot: o.slot, index: o.index },
              header: { 'If-Match': o.etag },
            },
            body: { itemId: o.itemId },
          }),
        );
      } catch (err) {
        if (err instanceof ApiError && err.status === 412) {
          await queryClient.refetchQueries({ queryKey: nutritionKeys.plan });
          await queryClient.refetchQueries({ queryKey: nutritionKeys.alternatives(o.planId, o.date, o.slot, o.index) });
          throw new PlanChangedError(err.message);
        }
        throw err;
      }
    },
    onSuccess: (plan) => planChanged(uid, plan),
  });
}

export function useShoppingList(planId: string | null, from: string | null, to: string | null) {
  return useQuery({
    queryKey: nutritionKeys.shopping(planId ?? '', from, to),
    enabled: !!planId,
    queryFn: async () =>
      data(
        await api.GET('/v1/meal-plans/{id}/shopping-list', {
          params: { path: { id: planId! }, query: { ...(from ? { from } : {}), ...(to ? { to } : {}) } },
        }),
      ),
  });
}

export function useNutritionHistory(from: string, to: string) {
  return useQuery({
    queryKey: nutritionKeys.history(from, to),
    queryFn: async () => data(await api.GET('/v1/nutrition/history', { params: { query: { from, to } } })),
  });
}

export function useFoodSearch(q: string, slot: MealSlot | null) {
  const query = q.trim();
  return useQuery({
    queryKey: nutritionKeys.search(query, slot),
    enabled: query.length >= 2,
    staleTime: 5 * 60_000,
    queryFn: async () =>
      data(await api.GET('/v1/foods', { params: { query: { q: query, limit: 25, ...(slot ? { slot } : {}) } } })),
  });
}

export function useRecentFoods() {
  return useQuery({
    queryKey: nutritionKeys.recent,
    queryFn: async () => data(await api.GET('/v1/nutrition/recent')),
  });
}

export function useFoodDetail(idOrSlug: string | null) {
  return useQuery({
    queryKey: nutritionKeys.item(idOrSlug ?? ''),
    enabled: !!idOrSlug,
    staleTime: 10 * 60_000,
    queryFn: async () => data(await api.GET('/v1/foods/{idOrSlug}', { params: { path: { idOrSlug: idOrSlug! } } })),
  });
}
